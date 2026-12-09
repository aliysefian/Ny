import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface Props {
  to: string
  title: ReactNode
  meta?: ReactNode
  summary?: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
}

/** A compact, list-style entry: used instead of card grids wherever content is a flat list. */
export function ItemRow({ to, title, meta, summary, leading, trailing }: Props) {
  return (
    <li className="flex items-start gap-3 py-4">
      {leading && <div className="mt-1 shrink-0 text-primary">{leading}</div>}
      <div className="min-w-0 flex-1">
        <Link to={to} className="text-[1.0625rem] font-bold text-ink underline-offset-4 hover:text-primary-dark hover:underline">
          {title}
        </Link>
        {meta && <div className="mt-0.5">{meta}</div>}
        {summary && <p className="mt-1 text-[0.95rem] leading-7 text-muted">{summary}</p>}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </li>
  )
}

export function ItemList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-line border-y border-line">
      {children}
    </ul>
  )
}
