import { AArrowDown, AArrowUp, ChevronDown, ChevronUp, Eraser, Maximize2, Minimize2, Moon, Search, Sun, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useTheme } from '@/features/theme/useTheme'
import { toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { stripAnsi } from '../engine/ansi'
import { lab, useLabState } from '../storage/store'
import { colorPrompt, type TerminalController } from '../terminal/controller'
import { AnsiText } from './AnsiText'
import { NanoEditor } from './NanoEditor'
import { Pager } from './Pager'
import { useTerminal } from './useTerminal'

interface Props {
  term: TerminalController
  expanded: boolean
  onExpand: () => void
  /** Extra toolbar buttons (reset …). */
  actions?: ReactNode
  className?: string
}

const TOUCH_KEYS: [string, string][] = [
  ['Tab', 'تکمیل خودکار'],
  ['↑', 'دستور قبلی'],
  ['↓', 'دستور بعدی'],
  ['←', 'حرکت به چپ'],
  ['→', 'حرکت به راست'],
  ['Ctrl+C', 'لغو دستور'],
  ['Ctrl+D', 'پایان ورودی یا خروج'],
  ...['/', '-', '~', '|', '>', '*', '"', '&'].map((c): [string, string] => [c, `نوشتن ${c}`]),
]

/** The screen of a virtual computer: output, input line, and the full-screen programs nano, less and top. */
export function Terminal({ term, expanded, onExpand, actions, className }: Props) {
  const s = useTerminal(term)
  const { settings } = useLabState()
  const { resolved } = useTheme()
  const scheme = settings.terminalTheme === 'site' ? resolved : settings.terminalTheme
  const input = useRef<HTMLInputElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLSpanElement>(null)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [hit, setHit] = useState(0)

  const focus = () => input.current?.focus({ preventScroll: true })
  const full = s.mode === 'editor' || s.mode === 'pager'

  useLayoutEffect(() => {
    const el = screen.current
    if (el) el.scrollTop = el.scrollHeight
  }, [s.lines, s.partial, s.prompt, s.live])
  useLayoutEffect(() => {
    if (!s.caret.key) return
    input.current?.setSelectionRange(s.caret.at, s.caret.at)
    const el = input.current
    if (el && s.caret.at === el.value.length) el.scrollLeft = el.scrollWidth
  }, [s.caret])
  useEffect(() => {
    const el = screen.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const char = (ruler.current?.getBoundingClientRect().width ?? 0) / 10
      if (char > 0) term.setCols(Math.floor((el.clientWidth - 24) / char))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [term, settings.fontSize, full])

  const matches = query ? s.lines.filter((l) => stripAnsi(l.text).toLowerCase().includes(query.toLowerCase())).map((l) => l.id) : []
  const show = (at: number) => {
    if (!matches.length) return
    const next = (at + matches.length) % matches.length
    setHit(next)
    const el = screen.current
    const line = el?.querySelector<HTMLElement>(`[data-line="${matches[next]}"]`)
    if (el && line) el.scrollTop = line.offsetTop - el.offsetTop - el.clientHeight / 2
  }

  const caret = () => [input.current?.selectionStart ?? s.input.length, input.current?.selectionEnd ?? s.input.length] as const
  const move = (at: number) => input.current?.setSelectionRange(at, at)
  /** A touch key: a named action, or a character to type. */
  const press = (key: string) => {
    if (key === 'Tab') term.tab(caret()[0])
    else if (key === '↑') term.history(-1)
    else if (key === '↓') term.history(1)
    else if (key === '←') move(Math.max(0, caret()[0] - 1))
    else if (key === '→') move(Math.min(s.input.length, caret()[1] + 1))
    else if (key === 'Ctrl+C') term.interrupt()
    else if (key === 'Ctrl+D') term.endOfInput()
    else term.type(key, ...caret())
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    const key = e.key.toLowerCase()
    if (s.mode === 'live' && (key === 'q' || (e.ctrlKey && key === 'c'))) {
      e.preventDefault()
      return key === 'q' ? term.finish() : term.interrupt()
    }
    if (e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
      const [from, to] = caret()
      const actions: Record<string, () => void> = {
        c: () => term.interrupt(),
        d: () => term.endOfInput(),
        l: () => term.clearScreen(),
        a: () => move(0),
        e: () => move(s.input.length),
        u: () => {
          term.setInput('')
          term.type(s.input.slice(from), 0)
          requestAnimationFrame(() => move(0))
        },
        k: () => term.setInput(s.input.slice(0, from)),
        f: () => setSearching(true),
      }
      // Copying selected text wins over Ctrl+C as an interrupt.
      if (key === 'c' && (from !== to || window.getSelection()?.toString())) return
      const action = actions[key]
      if (!action) return
      e.preventDefault()
      e.stopPropagation()
      return action()
    }
    if (e.key === 'Tab' && !e.shiftKey && s.mode === 'shell' && s.input.trim()) {
      // An empty line lets Tab leave the terminal, so keyboard users are never trapped.
      e.preventDefault()
      term.tab(caret()[0])
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      term.history(e.key === 'ArrowUp' ? -1 : 1)
    }
  }
  const onPaste = (e: ClipboardEvent) => {
    const text = e.clipboardData.getData('text/plain')
    if (!/[\r\n]/.test(text)) return
    e.preventDefault()
    term.paste(text, ...caret())
  }

  return (
    <section
      aria-label="ترمینال"
      data-scheme={scheme}
      data-testid="terminal"
      data-mode={s.mode}
      className={cn('term flex min-h-0 flex-col overflow-hidden rounded-md border border-line-strong', className)}
      style={{ '--t-size': `${settings.fontSize}px` } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[var(--t-line)] bg-[var(--t-bar)] px-2 py-1">
        <p className="flex-1 truncate font-mono text-xs text-[var(--t-dim)]" dir="ltr">{s.prompt.replace(/[$#] $/, '')}</p>
        <button type="button" className="term-btn" aria-label="جست‌وجو در خروجی" title="جست‌وجو در خروجی (Ctrl+F)" aria-pressed={searching} onClick={() => setSearching(!searching)}><Search aria-hidden className="size-4" /></button>
        <button type="button" className="term-btn" aria-label="کوچک‌تر کردن نوشته" title="کوچک‌تر کردن نوشته" disabled={settings.fontSize <= 12} onClick={() => lab.setSettings({ fontSize: settings.fontSize - 1 })}><AArrowDown aria-hidden className="size-4" /></button>
        <button type="button" className="term-btn" aria-label="بزرگ‌تر کردن نوشته" title="بزرگ‌تر کردن نوشته" disabled={settings.fontSize >= 24} onClick={() => lab.setSettings({ fontSize: settings.fontSize + 1 })}><AArrowUp aria-hidden className="size-4" /></button>
        <button type="button" className="term-btn" aria-label={scheme === 'dark' ? 'ترمینال روشن' : 'ترمینال تیره'} title={scheme === 'dark' ? 'ترمینال روشن' : 'ترمینال تیره'} onClick={() => lab.setSettings({ terminalTheme: scheme === 'dark' ? 'light' : 'dark' })}>
          {scheme === 'dark' ? <Sun aria-hidden className="size-4" /> : <Moon aria-hidden className="size-4" />}
        </button>
        <button type="button" className="term-btn" aria-label="خالی کردن صفحه" title="خالی کردن صفحه (Ctrl+L)" onClick={() => { term.clearScreen(); focus() }}><Eraser aria-hidden className="size-4" /></button>
        {actions}
        <button type="button" className="term-btn" aria-label={expanded ? 'خروج از حالت تمام‌صفحه' : 'تمام‌صفحه'} title={expanded ? 'خروج از حالت تمام‌صفحه' : 'تمام‌صفحه'} aria-pressed={expanded} onClick={onExpand}>
          {expanded ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}
        </button>
      </div>
      {searching && (
        <form
          role="search"
          className="flex items-center gap-1 border-b border-[var(--t-line)] bg-[var(--t-bar)] px-2 py-1"
          onSubmit={(e) => {
            e.preventDefault()
            show(hit + 1)
          }}
        >
          <input
            autoFocus
            type="search"
            aria-label="متن جست‌وجو در خروجی"
            placeholder="جست‌وجو در خروجی…"
            className="min-h-9 min-w-0 flex-1 rounded-sm border border-[var(--t-line)] bg-[var(--t-bg)] px-2 text-sm text-[var(--t-ink)]"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setHit(0)
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return
              setSearching(false)
              setQuery('')
              focus()
            }}
          />
          <span role="status" className="text-xs text-[var(--t-dim)]">{query && (matches.length ? `${toPersianDigits(Math.min(hit + 1, matches.length))} از ${toPersianDigits(matches.length)}` : 'پیدا نشد')}</span>
          <button type="button" className="term-btn" aria-label="نتیجهٔ قبلی" onClick={() => show(hit - 1)}><ChevronUp aria-hidden className="size-4" /></button>
          <button type="button" className="term-btn" aria-label="نتیجهٔ بعدی" onClick={() => show(hit + 1)}><ChevronDown aria-hidden className="size-4" /></button>
          <button type="button" className="term-btn" aria-label="بستن جست‌وجو" onClick={() => { setSearching(false); setQuery('') }}><X aria-hidden className="size-4" /></button>
        </form>
      )}

      {s.mode === 'editor' && <NanoEditor term={term} onClose={() => requestAnimationFrame(focus)} />}
      {s.mode === 'pager' && <Pager term={term} onClose={() => requestAnimationFrame(focus)} />}
      <div
        ref={screen}
        hidden={full}
        className="term-text relative min-h-0 flex-1 overflow-y-auto px-3 py-2"
        onMouseUp={() => {
          if (!window.getSelection()?.toString()) focus()
        }}
        onKeyDown={onKeyDown}
      >
        <span ref={ruler} aria-hidden className="invisible absolute">0123456789</span>
        <div role="log" aria-label="خروجی ترمینال" aria-live="polite">
          {s.lines.map((l) => (
            <div key={l.id} data-line={l.id} className={cn('term-line', query && matches[hit] === l.id && 'bg-[var(--t-bar)]')}>
              <AnsiText text={l.text} query={query || undefined} />
            </div>
          ))}
        </div>
        {s.mode === 'live' && (
          <>
            <pre className="term-text" aria-label="نمایش زنده">{s.live.split('\n').map((l, i) => <div key={i} className="term-line"><AnsiText text={l} /></div>)}</pre>
            <button type="button" className="term-btn" onClick={() => { term.finish(); focus() }}>خروج <kbd>q</kbd></button>
          </>
        )}
        {s.mode === 'closed' && (
          <p className="py-2 font-sans" dir="rtl">
            نشست بسته شد.{' '}
            <button type="button" className="term-btn border border-[var(--t-line)]" onClick={() => { term.reopen(); focus() }}>باز کردن دوباره</button>
          </p>
        )}
        <form
          className="flex flex-wrap"
          onSubmit={(e) => {
            e.preventDefault()
            term.enter()
          }}
        >
          <label htmlFor="lab-input" className="max-w-full whitespace-pre-wrap">
            <span className="sr-only">{s.secret ? 'رمز فرضی' : 'خط فرمان'} </span>
            {s.mode === 'shell' ? <AnsiText text={colorPrompt(s.prompt)} /> : <AnsiText text={s.partial} />}
          </label>
          <input
            ref={input}
            id="lab-input"
            className="term-input"
            data-secret={s.secret}
            value={s.input}
            readOnly={s.mode === 'busy' || s.mode === 'live' || s.mode === 'closed'}
            maxLength={4000}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={(e) => term.setInput(e.target.value)}
            onPaste={onPaste}
          />
        </form>
      </div>
      {s.secret && <p className="border-t border-[var(--t-line)] bg-[var(--t-bar)] px-3 py-1 text-sm">هنگام نوشتن رمز چیزی دیده نمی‌شود. رمز این‌جا فرضی است؛ <strong>هیچ رمز واقعی ننویس.</strong></p>}
      {s.queued > 0 && <p role="status" className="border-t border-[var(--t-line)] bg-[var(--t-bar)] px-3 py-1 text-sm">{toPersianDigits(s.queued)} خط چسبانده‌شده در صف است؛ هر بار Enter بزنی خط بعدی می‌آید. لغو: Ctrl+C</p>}
      {!full && (
        <div role="group" aria-label="کلیدهای کمکی" className="flex gap-1 overflow-x-auto border-t border-[var(--t-line)] bg-[var(--t-bar)] p-1.5 lg:hidden [@media(pointer:coarse)]:flex" dir="ltr">
          {TOUCH_KEYS.map(([label, fa]) => (
            // Keeping focus on the input keeps the on-screen keyboard open.
            <button key={label} type="button" className="term-key" aria-label={fa} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => press(label)}>{label}</button>
          ))}
        </div>
      )}
    </section>
  )
}
