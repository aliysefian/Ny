import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stripAnsi } from '@/features/linux-lab/engine/ansi'
import { createMachine } from '@/features/linux-lab/engine/initial'
import { TerminalController } from '@/features/linux-lab/terminal/controller'
import { cutLine, find, isModified, openNano, paste, position, typeText } from '@/features/linux-lab/terminal/nano'

let t: TerminalController
const screen = () => stripAnsi(t.state.lines.map((l) => l.text).join('\n'))
const send = (text: string) => {
  t.setInput(text)
  t.enter()
}
beforeEach(() => {
  vi.useFakeTimers()
  t = new TerminalController(createMachine())
})
afterEach(() => {
  t.dispose()
  vi.useRealTimers()
})

describe('terminal controller', () => {
  it('runs a line and shows a new prompt', () => {
    send('cd /etc')
    expect(t.state).toMatchObject({ mode: 'shell', prompt: 'student@linux-lab:/etc$ ', input: '' })
    expect(screen()).toBe('student@linux-lab:~$ cd /etc')
  })
  it('never echoes passwords', () => {
    send('sudo whoami')
    expect(t.state).toMatchObject({ mode: 'input', secret: true, partial: '[sudo] password for student: ' })
    send('student')
    expect(screen()).toContain('root')
    expect(screen()).not.toMatch(/student: student/)
    expect(t.machine.session.history).toEqual(['sudo whoami'])
  })
  it('walks through the history and returns to the draft', () => {
    send('pwd')
    send('whoami')
    t.setInput('dra')
    t.history(-1)
    expect(t.state.input).toBe('whoami')
    t.history(-1)
    t.history(-1)
    expect(t.state.input).toBe('pwd')
    t.history(1)
    t.history(1)
    expect(t.state.input).toBe('dra')
  })
  it('completes with Tab and lists choices on the second one', () => {
    t.setInput('cd Doc')
    t.tab(6)
    expect(t.state.input).toBe('cd Documents/')
    t.setInput('cd D')
    t.tab(4)
    expect(screen()).toBe('')
    t.tab(4)
    expect(screen()).toContain('Desktop/  Documents/  Downloads/')
  })
  it('interrupts lines and running commands', () => {
    t.setInput('half')
    t.interrupt()
    expect(screen()).toContain('half^C')
    send('ping server.lab')
    expect(t.state.mode).toBe('busy')
    vi.advanceTimersByTime(2100)
    t.interrupt()
    expect(t.state.mode).toBe('shell')
    expect(screen()).toContain('3 packets transmitted')
    const lines = t.state.lines.length
    vi.advanceTimersByTime(5000)
    expect(t.state.lines.length).toBe(lines)
  })
  it('clears the screen but not the history', () => {
    send('pwd')
    send('clear')
    expect(t.state.lines).toEqual([])
    expect(t.machine.session.history).toHaveLength(2)
  })
  it('keeps output without a final line break off the prompt line', () => {
    send('printf abc')
    expect(screen()).toContain('\nabc')
    expect(t.state.partial).toBe('')
  })
  it('never runs pasted lines by itself', () => {
    t.paste('mkdir a\nrm -r a\n', 0, 0)
    expect(t.state).toMatchObject({ input: 'mkdir a', queued: 1 })
    expect(t.machine.log).toHaveLength(0)
    t.enter()
    expect(t.state).toMatchObject({ input: 'rm -r a', queued: 0 })
    expect(t.machine.fs.peek('/home/student/a')).not.toBeNull()
  })
  it('inserts commands without running them', () => {
    t.insert('rm -rf ~\n')
    expect(t.state.input).toBe('rm -rf ~ ')
    expect(t.machine.log).toHaveLength(0)
  })
  it('opens nano, saves into the virtual files and returns', () => {
    const changed = vi.fn()
    t.onChange(changed)
    send('nano a.txt')
    expect(t.state.mode).toBe('editor')
    expect(t.save('a.txt', 'hello')).toEqual({ ok: true, lines: 1 })
    expect(changed).toHaveBeenCalledTimes(1)
    expect(t.machine.fs.peek('/home/student/a.txt')?.content).toBe('hello\n')
    t.finish()
    expect(t.state.mode).toBe('shell')
  })
  it('closes on Ctrl+D and reopens on Enter', () => {
    t.endOfInput()
    expect(t.state.mode).toBe('closed')
    t.enter()
    expect(t.state).toMatchObject({ mode: 'shell', prompt: 'student@linux-lab:~$ ' })
  })
  it('redraws top until it is closed', () => {
    send('top')
    expect(t.state.mode).toBe('live')
    expect(t.state.live).toContain('PID')
    vi.advanceTimersByTime(6100)
    t.finish()
    expect(t.state).toMatchObject({ mode: 'shell', live: '' })
  })
})

describe('nano editing', () => {
  const open = (text: string, cursor = 0) => ({ ...openNano('f', text, ''), cursor })
  it('hides the final line break and tracks changes', () => {
    const s = open('a\nb\n')
    expect(s.text).toBe('a\nb')
    expect(isModified(s)).toBe(false)
    expect(isModified(typeText(s, 'a\nbc', 4))).toBe(true)
  })
  it('cuts consecutive lines together and pastes them', () => {
    let s = cutLine(cutLine(open('one\ntwo\nthree\n', 1)))
    expect(s).toMatchObject({ text: 'three', cut: 'one\ntwo\n', cursor: 0 })
    s = paste(s)
    expect(s.text).toBe('one\ntwo\nthree')
    s = cutLine(typeText(s, s.text, 0))
    expect(s.cut).toBe('one\n')
  })
  it('searches, wraps and reports a missing word', () => {
    const s = open('cat dog CAT', 0)
    const first = find(s, 'cat')
    expect(first.cursor).toBe(8)
    expect(find(first, 'cat')).toMatchObject({ cursor: 0, message: 'Search Wrapped' })
    expect(find(s, 'x')).toMatchObject({ found: false, message: '"x" not found' })
  })
  it('reports the position', () => {
    expect(position(open('ab\ncd', 4))).toBe('line 2/2, col 2, char 4/5')
  })
})
