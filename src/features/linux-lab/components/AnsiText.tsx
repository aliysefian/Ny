import { memo } from 'react'
import { parseAnsi, stripAnsi } from '../engine/ansi'

/** Terminal text as styled spans. React escapes the content, so output can never become markup. */
export const AnsiText = memo(function AnsiText({ text, query }: { text: string; query?: string }) {
  if (query) {
    const plain = stripAnsi(text)
    const at = plain.toLowerCase().indexOf(query.toLowerCase())
    if (at >= 0) {
      const parts: { t: string; hit: boolean }[] = []
      let from = 0
      for (let i = at; i >= 0; i = plain.toLowerCase().indexOf(query.toLowerCase(), from)) {
        parts.push({ t: plain.slice(from, i), hit: false }, { t: plain.slice(i, i + query.length), hit: true })
        from = i + query.length
      }
      parts.push({ t: plain.slice(from), hit: false })
      return parts.map((p, i) => (p.hit ? <mark key={i}>{p.t}</mark> : p.t))
    }
  }
  return parseAnsi(text).map((s, i) => (s.className ? <span key={i} className={s.className}>{s.text}</span> : s.text))
})
