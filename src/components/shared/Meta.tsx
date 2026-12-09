import { Clock } from 'lucide-react'
import type { Difficulty } from '@/schemas/content'
import { difficultyLabels, difficultyLevel } from '@/lib/labels'
import { formatMinutes } from '@/lib/persian'

/** Difficulty is shown as text plus filled dots, never by color alone. */
export function DifficultyMark({ level }: { level: Difficulty }) {
  const n = difficultyLevel[level]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className="inline-flex gap-0.5">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`size-1.5 rounded-full ${i <= n ? 'bg-primary' : 'bg-line-strong/40'}`} />
        ))}
      </span>
      {difficultyLabels[level]}
    </span>
  )
}

export function Duration({ minutes }: { minutes: number }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Clock aria-hidden className="size-4" />
      {formatMinutes(minutes)}
    </span>
  )
}

/** A quiet, inline row of facts separated by dots. */
export function MetaLine({ items }: { items: (React.ReactNode | false | null | undefined)[] }) {
  const shown = items.filter(Boolean)
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted">
      {shown.map((item, i) => (
        <span key={i} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden className="text-line-strong">·</span>}
          {item}
        </span>
      ))}
    </p>
  )
}
