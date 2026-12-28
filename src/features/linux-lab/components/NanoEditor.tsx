import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { normalizePath } from '../engine/fs'
import type { TerminalController } from '../terminal/controller'
import { cutLine, find, isModified, openNano, paste, position, typeText, type NanoState } from '../terminal/nano'

type Prompt =
  | { kind: 'write'; value: string; leave: boolean }
  | { kind: 'overwrite'; value: string; leave: boolean }
  | { kind: 'exit' }
  | { kind: 'search'; value: string }
  | null

const HELP = `This is a small version of GNU nano, made for practice.

^G  F1   show or hide this help
^O  F3   write the file (save)
^X  F2   leave the editor
^W  F6   search for a word
^K  F9   cut the current line
^U  F10  paste the cut lines
^C       show the cursor position

^ means the Ctrl key. Browsers keep Ctrl+W for closing the tab,
so use F6 or the button below to search.

Not available here: undo, replace, syntax colours, several files at once.
`

type Action = 'help' | 'write' | 'exit' | 'search' | 'cut' | 'paste' | 'position'
const KEYS: [string, string, string, Action][] = [
  ['^G', 'Help', 'راهنما', 'help'],
  ['^O', 'Write Out', 'ذخیره', 'write'],
  ['^W', 'Where Is', 'جست‌وجو (F6)', 'search'],
  ['^K', 'Cut', 'بریدن خط', 'cut'],
  ['^U', 'Paste', 'چسباندن خط', 'paste'],
  ['^X', 'Exit', 'خروج', 'exit'],
]

/** Terminal-style editor on top of a plain textarea, so mobile keyboards, selection and copy/paste just work. */
export function NanoEditor({ term, onClose }: { term: TerminalController; onClose: () => void }) {
  const request = term.getState().editor!
  const [s, setS] = useState<NanoState>(() => openNano(request.path, request.content, request.isNew ? '[ New File ]' : request.writable ? `[ Read ${request.content ? request.content.replace(/\n$/, '').split('\n').length : 0} lines ]` : `[ File '${request.path}' is unwritable ]`))
  const [prompt, setPrompt] = useState<Prompt>(null)
  const [help, setHelp] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const modified = isModified(s)

  useEffect(() => {
    if (!prompt) area.current?.focus({ preventScroll: true })
  }, [prompt, help])
  // Moves the real caret after a change made by a shortcut.
  useLayoutEffect(() => {
    const el = area.current
    if (el && el.selectionStart !== s.cursor && document.activeElement === el) el.setSelectionRange(s.cursor, s.cursor)
  }, [s.text, s.cursor])
  useEffect(() => {
    if (!modified) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [modified])

  const close = () => {
    term.finish()
    onClose()
  }
  const write = (path: string, leave: boolean, confirmed = false) => {
    const { machine } = term
    const target = normalizePath(path, machine.session.cwd)
    if (!confirmed && path !== s.path && machine.fs.peek(target)) return setPrompt({ kind: 'overwrite', value: path, leave })
    const result = term.save(path, s.text)
    setPrompt(null)
    if (!result.ok) return setS({ ...s, message: `[ ${result.error} ]` })
    if (leave) return close()
    setS({ ...s, saved: s.text, path, message: `[ Wrote ${result.lines} line${result.lines === 1 ? '' : 's'} ]`, cutting: false })
  }
  const live = () => ({ ...s, cursor: area.current?.selectionStart ?? s.cursor })
  const run: Record<Action, () => void> = {
    help: () => setHelp(!help),
    write: () => setPrompt({ kind: 'write', value: s.path, leave: false }),
    exit: () => (modified ? setPrompt({ kind: 'exit' }) : close()),
    search: () => {
      setS(live())
      setPrompt({ kind: 'search', value: '' })
    },
    cut: () => setS(cutLine(live())),
    paste: () => setS(paste(live())),
    position: () => {
      const now = live()
      setS({ ...now, message: `[ ${position(now)} ]` })
    },
  }
  const cancel = () => {
    setPrompt(null)
    setS({ ...s, message: '[ Cancelled ]' })
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const key = e.key.toLowerCase()
    const byFunctionKey: Record<string, Action> = { f1: 'help', f2: 'exit', f3: 'write', f6: 'search', f9: 'cut', f10: 'paste' }
    const byCtrl: Record<string, Action> = { g: 'help', o: 'write', x: 'exit', w: 'search', k: 'cut', u: 'paste', c: 'position' }
    const selecting = area.current && area.current.selectionStart !== area.current.selectionEnd
    // With a selection, Ctrl+C and Ctrl+X keep their usual browser meaning.
    if (e.ctrlKey && selecting && (key === 'c' || key === 'x')) return
    const action = e.ctrlKey && !e.altKey && !e.metaKey ? byCtrl[key] : byFunctionKey[key]
    if (!action) return
    e.preventDefault()
    e.stopPropagation()
    run[action]()
  }
  const onPromptKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'c')) {
      e.preventDefault()
      cancel()
    } else if (prompt?.kind === 'exit' || prompt?.kind === 'overwrite') {
      const k = e.key.toLowerCase()
      if (k === 'y') {
        e.preventDefault()
        yes()
      } else if (k === 'n') {
        e.preventDefault()
        no()
      }
    }
  }
  const yes = () => (prompt?.kind === 'overwrite' ? write(prompt.value, prompt.leave, true) : setPrompt({ kind: 'write', value: s.path, leave: true }))
  const no = () => (prompt?.kind === 'overwrite' ? setPrompt({ kind: 'write', value: prompt.value, leave: prompt.leave }) : close())

  return (
    <div role="group" aria-label="ویرایشگر نانو" className="flex min-h-0 flex-1 flex-col" dir="ltr">
      <p className="term-text grid grid-cols-[auto_1fr_auto] gap-3 bg-[var(--t-ink)] px-2 text-[var(--t-bg)]" data-testid="nano-title">
        <span className="max-sm:hidden">GNU nano 7.2</span>
        <span className="truncate text-center">{s.path || 'New Buffer'}</span>
        <span>{modified ? 'Modified' : ''}</span>
      </p>
      {help && <pre className="term-text max-h-[45%] shrink-0 overflow-auto border-b border-[var(--t-line)] px-2 py-1" tabIndex={0} aria-label="راهنمای نانو">{HELP}</pre>}
      <textarea
        ref={area}
        aria-label={`متن فایل ${s.path || 'بدون نام'}`}
        className="term-text min-h-24 w-full flex-1 resize-none border-0 bg-transparent px-2 focus-visible:outline-none"
        value={s.text}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        readOnly={prompt !== null}
        onChange={(e) => setS(typeText(s, e.target.value, e.target.selectionStart))}
        onSelect={(e) => {
          const at = e.currentTarget.selectionStart
          if (at !== s.cursor) setS((x) => ({ ...x, cursor: at, cutting: false }))
        }}
        onKeyDown={onKeyDown}
      />
      <div role="status" className="term-text min-h-[1.5em] text-center" data-testid="nano-status">{prompt ? '' : s.message}</div>
      {prompt && (
        <form
          className="term-text flex flex-wrap items-center gap-2 bg-[var(--t-ink)] px-2 text-[var(--t-bg)]"
          onKeyDown={onPromptKey}
          onSubmit={(e) => {
            e.preventDefault()
            if (prompt.kind === 'write') write(prompt.value.trim(), prompt.leave)
            else if (prompt.kind === 'search') {
              setS(find(s, prompt.value))
              setPrompt(null)
            }
          }}
        >
          {prompt.kind === 'write' || prompt.kind === 'search' ? (
            <>
              <label htmlFor="nano-prompt">{prompt.kind === 'write' ? 'File Name to Write:' : 'Search:'}</label>
              <input id="nano-prompt" autoFocus className="term-input" autoComplete="off" autoCapitalize="none" spellCheck={false} value={prompt.value} onChange={(e) => setPrompt({ ...prompt, value: e.target.value })} style={{ caretColor: 'var(--t-bg)' }} />
              <button type="submit" className="min-h-9 px-2 underline">Enter</button>
            </>
          ) : (
            <>
              <span>{prompt.kind === 'exit' ? 'Save modified buffer?' : `File "${prompt.value}" exists; OVERWRITE?`}</span>
              <button type="button" autoFocus className="min-h-9 px-2 underline" onClick={yes}>Y Yes</button>
              <button type="button" className="min-h-9 px-2 underline" onClick={no}>N No</button>
            </>
          )}
          <button type="button" className="min-h-9 px-2 underline" onClick={cancel}>^C Cancel</button>
        </form>
      )}
      <div className="grid grid-cols-3 border-t border-[var(--t-line)] sm:grid-cols-6" role="group" aria-label="کلیدهای نانو">
        {KEYS.map(([k, en, fa, action]) => (
          <button key={k} type="button" className="term-btn flex-col !gap-0 py-1 leading-tight" onMouseDown={(e) => e.preventDefault()} onClick={() => run[action]()}>
            <span className="font-mono text-xs"><span className="t-inverse bg-[var(--t-ink)] px-1 text-[var(--t-bg)]">{k}</span> {en}</span>
            <span className="font-sans text-xs text-[var(--t-dim)]" dir="rtl">{fa}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
