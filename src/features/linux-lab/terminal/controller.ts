import { complete } from '../engine/complete'
import type { Machine } from '../engine/machine'
import { Interrupt, type ExecRecord, type HostRequest, type Reply, type SaveResult } from '../engine/types'

export interface Line {
  id: number
  text: string
}
export type Mode = 'shell' | 'busy' | 'input' | 'editor' | 'pager' | 'live' | 'closed'
type Editor = Extract<HostRequest, { type: 'editor' }>
type Pager = Extract<HostRequest, { type: 'pager' }>

export interface TerminalState {
  lines: Line[]
  /** Output after the last line break: a prompt such as "Password: ", or a command still printing. */
  partial: string
  mode: Mode
  prompt: string
  input: string
  /** Set when code (not typing) changed the input: the view moves the caret there. */
  caret: { at: number; key: number }
  secret: boolean
  editor: Editor | null
  pager: Pager | null
  live: string
  /** Pasted lines still waiting; each Enter brings the next one. Nothing pasted ever runs by itself. */
  queued: number
  /** Changes whenever the virtual computer may have changed. */
  revision: number
}

const MAX_LINES = 1500
const CLEAR = '\u001b[H\u001b[2J'

/** Ubuntu's colours: green user@host, blue path. */
export function colorPrompt(prompt: string) {
  const m = /^([^:]+):(.*)([$#] )$/.exec(prompt)
  return m ? `\u001b[1;32m${m[1]}\u001b[0m:\u001b[1;34m${m[2]}\u001b[0m${m[3]}` : prompt
}

/**
 * Connects a virtual computer to a screen: runs lines, answers the requests of running commands, keeps the
 * visible output, and handles history and completion. Knows nothing about React or the DOM.
 */
export class TerminalController {
  state: TerminalState
  private recordListeners = new Set<(record: ExecRecord) => void>()
  private changeListeners = new Set<() => void>()
  private listeners = new Set<() => void>()
  private gen: Generator<HostRequest, ExecRecord | null, Reply> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private nextId = 1
  private keys = 1
  private historyAt: number | null = null
  private draft = ''
  private pasted: string[] = []
  private lastTab = ''
  /** Output of the current synchronous step; flushed to the state once. */
  private buffer = ''

  constructor(readonly machine: Machine) {
    this.state = { lines: [], partial: '', mode: machine.closed ? 'closed' : 'shell', prompt: machine.promptText, input: '', caret: { at: 0, key: 0 }, secret: false, editor: null, pager: null, live: '', queued: 0, revision: 0 }
    machine.onOutput = (t) => void (this.buffer += t)
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => void this.listeners.delete(l)
  }
  getState = () => this.state
  /** Called after every executed line, when the computer is idle again. */
  onRecord(fn: (record: ExecRecord) => void) {
    this.recordListeners.add(fn)
    return () => void this.recordListeners.delete(fn)
  }
  /** Called when something worth storing happened: a finished line, a save in nano, a restart. */
  onChange(fn: () => void) {
    this.changeListeners.add(fn)
    return () => void this.changeListeners.delete(fn)
  }
  /** Width of the visible screen in characters; ls and top lay out their columns by it. */
  setCols(cols: number) {
    this.machine.cols = Math.max(20, Math.min(240, cols))
  }

  private set(change: Partial<TerminalState>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((l) => l())
  }

  /** Splits new output into lines, honouring "clear screen" and carriage returns. */
  private absorb(text: string): Pick<TerminalState, 'lines' | 'partial'> {
    let { lines, partial } = this.state
    if (!text) return { lines, partial }
    const cleared = text.lastIndexOf(CLEAR)
    if (cleared >= 0) {
      lines = []
      partial = ''
      text = text.slice(cleared + CLEAR.length)
    }
    const parts = (partial + text).split('\n')
    partial = parts.pop()!
    if (parts.length) lines = [...lines, ...parts.map((t) => ({ id: this.nextId++, text: t.slice(t.lastIndexOf('\r', t.length - 2) + 1).replace(/\r$/, '') }))]
    return { lines: lines.length > MAX_LINES ? lines.slice(-MAX_LINES) : lines, partial }
  }
  private flush() {
    const out = this.absorb(this.buffer)
    this.buffer = ''
    return out
  }

  /* -------------------------------------------------------------- input */
  setInput(input: string) {
    this.historyAt = null
    this.lastTab = ''
    this.set({ input })
  }
  private place(input: string, at = input.length) {
    this.set({ input, caret: { at, key: this.keys++ } })
  }
  /** Puts a command on the line without running it. */
  insert(text: string) {
    if (this.state.mode !== 'shell') return false
    this.historyAt = null
    this.place(text.replace(/[\r\n]+/g, ' '))
    return true
  }
  /** Adds text at the caret (touch keys, file names from the explorer). */
  type(text: string, from: number, to = from) {
    const { input, mode } = this.state
    if (mode !== 'shell' && mode !== 'input') return
    this.place(input.slice(0, from) + text + input.slice(to), from + text.length)
  }
  /** A paste of several lines: the first goes on the line, the rest wait for Enter. */
  paste(text: string, from: number, to: number) {
    const [first = '', ...rest] = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n')
    this.type(first, from, to)
    if (this.state.mode === 'shell') {
      this.pasted = rest.filter((l) => l.trim())
      this.set({ queued: this.pasted.length })
    }
  }

  history(step: -1 | 1) {
    if (this.state.mode !== 'shell') return
    const h = this.machine.session.history
    const at = this.historyAt ?? h.length
    const next = at + step
    if (next < 0 || next > h.length || (this.historyAt === null && step === 1)) return
    if (this.historyAt === null) this.draft = this.state.input
    this.historyAt = next === h.length ? null : next
    this.place(next === h.length ? this.draft : h[next]!)
  }

  tab(cursor: number) {
    if (this.state.mode !== 'shell') return
    const { input } = this.state
    const c = complete(this.machine, input, cursor)
    if (c.line !== input) {
      this.lastTab = ''
      this.place(c.line, c.cursor)
      return
    }
    // The second Tab in a row lists the possibilities, like bash.
    if (c.options.length > 1 && this.lastTab === `${input}\0${cursor}`) {
      const shown = c.options.slice(0, 200)
      this.buffer += `${colorPrompt(this.state.prompt)}${input}\n${shown.join('  ')}${c.options.length > 200 ? '  …' : ''}\n`
      this.set(this.flush())
    }
    this.lastTab = `${input}\0${cursor}`
  }

  /* ---------------------------------------------------------- execution */
  enter() {
    const { mode, input, prompt } = this.state
    if (mode === 'closed') return this.reopen()
    if (mode === 'input') {
      this.buffer += `${this.state.secret ? '' : input}\n`
      this.set({ input: '', secret: false, mode: 'busy' })
      return this.step(() => this.gen!.next(input))
    }
    if (mode !== 'shell') return
    this.historyAt = null
    this.lastTab = ''
    this.buffer += `${colorPrompt(prompt)}${input}\n`
    this.gen = this.machine.execute(input)
    this.set({ input: '', mode: 'busy' })
    this.step(() => this.gen!.next())
  }

  /** Ctrl+C */
  interrupt() {
    const { mode, input, prompt } = this.state
    if (mode === 'shell') {
      this.buffer += `${colorPrompt(prompt)}${input}^C\n`
      this.pasted = []
      this.historyAt = null
      this.set({ ...this.flush(), input: '', queued: 0 })
      return
    }
    if (mode === 'closed' || mode === 'editor' || !this.gen) return
    this.buffer += '^C\n'
    this.pasted = []
    this.set({ input: '', secret: false, queued: 0 })
    this.step(() => this.gen!.throw(new Interrupt()))
  }
  /** Ctrl+D: end of input, or leaving the shell when the line is empty. */
  endOfInput() {
    const { mode, input } = this.state
    if (input) return
    if (mode === 'input') {
      this.buffer += '\n'
      this.set({ secret: false, mode: 'busy' })
      this.step(() => this.gen!.next(null))
    } else if (mode === 'shell') {
      this.insert('exit')
      this.enter()
    }
  }
  /** Ctrl+L */
  clearScreen() {
    if (this.state.mode === 'shell' || this.state.mode === 'closed') this.set({ lines: [], partial: '' })
  }
  /** Leaves nano, less or top. */
  finish() {
    if (!this.gen || !['editor', 'pager', 'live'].includes(this.state.mode)) return
    this.step(() => this.gen!.next(null))
  }
  /** nano: write to the virtual filesystem. The file explorer sees the result at once. */
  save(path: string, text: string): SaveResult {
    const result = this.state.editor?.save(path, text) ?? { ok: false, error: 'No file is open' }
    if (result.ok) {
      this.set({ revision: this.state.revision + 1 })
      this.changeListeners.forEach((l) => l())
    }
    return result
  }
  reopen() {
    this.machine.reopen()
    this.buffer = ''
    this.set({ lines: [], partial: '', mode: 'shell', prompt: this.machine.promptText, input: '', revision: this.state.revision + 1 })
    this.changeListeners.forEach((l) => l())
  }

  private step(advance: () => IteratorResult<HostRequest, ExecRecord | null>) {
    clearTimeout(this.timer)
    let result: IteratorResult<HostRequest, ExecRecord | null>
    try {
      result = advance()
    } catch (e) {
      // A bug in a command must not take the whole lab down.
      console.error(e)
      this.buffer += 'bash: [simulator] internal error\n'
      result = { done: true, value: null }
    }
    if (result.done) return this.done(result.value)
    const request = result.value
    const idle = { editor: null, pager: null, live: '', revision: this.state.revision + 1 }
    switch (request.type) {
      case 'input': {
        this.buffer += request.prompt
        const { lines, partial } = this.flush()
        return this.set({ ...idle, lines, partial, mode: 'input', secret: request.secret, input: '' })
      }
      case 'editor':
        return this.set({ ...idle, ...this.flush(), mode: 'editor', editor: request })
      case 'pager':
        return this.set({ ...idle, ...this.flush(), mode: 'pager', pager: request })
      case 'sleep':
        this.set({ ...idle, ...this.flush(), mode: 'busy' })
        this.timer = setTimeout(() => this.step(() => this.gen!.next(null)), request.ms)
        return
      case 'live': {
        const draw = () => {
          this.set({ ...idle, ...this.flush(), mode: 'live', live: request.render() })
          this.timer = setTimeout(draw, request.interval)
        }
        return draw()
      }
    }
  }

  private done(record: ExecRecord | null) {
    this.gen = null
    const { machine } = this
    // Output without a final line break stays visible on its own line instead of being glued to the prompt.
    const out = this.flush()
    if (out.partial) {
      this.set(out)
      this.buffer = '\n'
    }
    const next = this.pasted.shift() ?? ''
    this.set({
      ...(out.partial ? this.flush() : out),
      mode: machine.closed ? 'closed' : 'shell',
      prompt: machine.promptText,
      editor: null,
      pager: null,
      live: '',
      secret: false,
      input: next,
      caret: { at: next.length, key: this.keys++ },
      queued: this.pasted.length,
      revision: this.state.revision + 1,
    })
    if (record) this.recordListeners.forEach((l) => l(record))
    this.changeListeners.forEach((l) => l())
  }

  /** Stops timers; the controller must not be used afterwards. */
  dispose() {
    clearTimeout(this.timer)
    this.gen = null
    this.listeners.clear()
    this.recordListeners.clear()
    this.changeListeners.clear()
  }
}
