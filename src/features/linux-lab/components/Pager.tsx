import { useEffect, useRef, useState } from 'react'
import { stripAnsi } from '../engine/ansi'
import type { TerminalController } from '../terminal/controller'
import { AnsiText } from './AnsiText'

/** The screen of less, more and man. */
export function Pager({ term, onClose }: { term: TerminalController; onClose: () => void }) {
  const { text, title } = term.getState().pager!
  const lines = text.replace(/\n$/, '').split('\n')
  const box = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [note, setNote] = useState('')
  const [found, setFound] = useState(-1)
  useEffect(() => {
    if (!searching) box.current?.focus({ preventScroll: true })
  }, [searching])

  const quit = () => {
    term.finish()
    onClose()
  }
  const scroll = (by: number) => box.current?.scrollBy({ top: by })
  const page = () => (box.current?.clientHeight ?? 300) - 30
  const jump = (from: number) => {
    if (!query) return
    const q = query.toLowerCase()
    const at = lines.findIndex((l, i) => i > from && stripAnsi(l).toLowerCase().includes(q))
    setNote(at < 0 ? 'Pattern not found' : '')
    if (at < 0) return
    setFound(at)
    const el = box.current?.querySelector<HTMLElement>(`[data-line="${at}"]`)
    if (el && box.current) box.current.scrollTop = el.offsetTop - box.current.offsetTop
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (searching || e.altKey || e.metaKey || (e.ctrlKey && e.key.toLowerCase() !== 'c')) return
    if (e.ctrlKey && window.getSelection()?.toString()) return
    const actions: Record<string, () => void> = {
      q: quit, Q: quit, c: () => e.ctrlKey && quit(), ' ': () => scroll(page()), f: () => scroll(page()), PageDown: () => scroll(page()),
      b: () => scroll(-page()), PageUp: () => scroll(-page()), j: () => scroll(24), ArrowDown: () => scroll(24), Enter: () => scroll(24), k: () => scroll(-24), ArrowUp: () => scroll(-24),
      g: () => box.current?.scrollTo({ top: 0 }), G: () => box.current?.scrollTo({ top: box.current.scrollHeight }), '/': () => setSearching(true), n: () => jump(found),
    }
    const action = actions[e.key]
    if (!action) return
    e.preventDefault()
    action()
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col" dir="ltr" onKeyDown={onKeyDown}>
      <div ref={box} role="document" aria-label={`نمایش ${title || 'متن'}`} tabIndex={0} className="term-text min-h-0 flex-1 overflow-auto px-3 py-1 focus-visible:outline-none">
        {lines.map((l, i) => (
          <div key={i} data-line={i} className="term-line"><AnsiText text={l} query={found >= 0 ? query : undefined} /></div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t border-[var(--t-line)] bg-[var(--t-bar)] px-2 py-1">
        {searching ? (
          <form
            className="term-text flex flex-1 items-center"
            onSubmit={(e) => {
              e.preventDefault()
              setSearching(false)
              jump(-1)
            }}
          >
            <label htmlFor="pager-search">/</label>
            <input id="pager-search" autoFocus className="term-input" value={query} autoComplete="off" spellCheck={false} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setSearching(false)} />
          </form>
        ) : (
          <span className="term-text flex-1 truncate" role="status">{note || `${title} (press q to quit)`}</span>
        )}
        <button type="button" className="term-btn" onClick={() => scroll(-page())}>صفحهٔ قبل <kbd>b</kbd></button>
        <button type="button" className="term-btn" onClick={() => scroll(page())}>صفحهٔ بعد <kbd>Space</kbd></button>
        <button type="button" className="term-btn" onClick={() => setSearching(true)}>جست‌وجو <kbd>/</kbd></button>
        <button type="button" className="term-btn" onClick={quit}>خروج <kbd>q</kbd></button>
      </div>
    </div>
  )
}
