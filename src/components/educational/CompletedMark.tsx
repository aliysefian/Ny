import { CheckCircle2, Circle } from 'lucide-react'

/** Status is conveyed with an icon shape and text, not color alone. */
export function CompletedMark({ done, label = 'انجام شده' }: { done: boolean; label?: string }) {
  return done ? (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-success">
      <CheckCircle2 aria-hidden className="size-5" />
      {label}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm text-muted">
      <Circle aria-hidden className="size-5" />
      <span className="sr-only">انجام نشده</span>
    </span>
  )
}
