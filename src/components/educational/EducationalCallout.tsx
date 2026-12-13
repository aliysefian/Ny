import { CheckCircle2, Info, Lightbulb, OctagonX, PencilLine, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type CalloutType = 'note' | 'example' | 'warning' | 'mistake' | 'exercise' | 'summary'

export const calloutMeta: Record<CalloutType, { title: string; icon: LucideIcon }> = {
  note: { title: 'نکته مهم', icon: Info },
  example: { title: 'مثال', icon: Lightbulb },
  warning: { title: 'هشدار', icon: TriangleAlert },
  mistake: { title: 'اشتباه رایج', icon: OctagonX },
  exercise: { title: 'تمرین', icon: PencilLine },
  summary: { title: 'آنچه یاد گرفتیم', icon: CheckCircle2 },
}

/** Markers accepted inside markdown blockquotes: `> [!نکته]`, `> [!WARNING]`, … (case-insensitive for latin). */
const markers: Record<string, CalloutType> = {
  'نکته': 'note',
  'نکته مهم': 'note',
  'note': 'note',
  'tip': 'note',
  'مثال': 'example',
  'example': 'example',
  'هشدار': 'warning',
  'warning': 'warning',
  'caution': 'warning',
  'اشتباه رایج': 'mistake',
  'mistake': 'mistake',
  'تمرین': 'exercise',
  'exercise': 'exercise',
  'آنچه یاد گرفتیم': 'summary',
  'خلاصه': 'summary',
  'summary': 'summary',
}

const normalizeKey = (s: string) => s.trim().replace(/‌/g, ' ').replace(/\s+/g, ' ').toLowerCase()

/** Parses "[!marker] optional title\nrest" → type, title and the remaining text; null if not a callout. */
export function parseCalloutMarker(text: string): { type: CalloutType; title?: string; rest: string } | null {
  const m = /^\s*\[!([^\]\n]+)\][ \t]*([^\n]*)(?:\n([\s\S]*))?$/.exec(text)
  if (!m) return null
  const type = markers[normalizeKey(m[1]!)]
  if (!type) return null
  const title = m[2]!.trim() || undefined
  return { type, title, rest: (m[3] ?? '').replace(/^\n+/, '') }
}

export function EducationalCallout({ type, title, className, children }: { type: CalloutType; title?: string; className?: string; children: ReactNode }) {
  const meta = calloutMeta[type]
  const Icon = meta.icon
  const heading = title ?? meta.title
  return (
    <aside className={cn('callout', `callout-${type}`, className)} aria-label={heading} data-callout={type}>
      <Icon aria-hidden className="callout-icon size-5 shrink-0" />
      <p className="callout-title">{heading}</p>
      <div className="callout-body">{children}</div>
    </aside>
  )
}
