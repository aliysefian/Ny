import { CheckCircle2, CircleHelp, RotateCcw, XCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/shared/Markdown'
import { toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'
import type { KnowledgeCheck as Check } from './knowledge-check'

const LETTERS = ['الف', 'ب', 'ج', 'د', 'ه', 'و']

/**
 * A single inline question with immediate, non-graded feedback. Nothing is stored:
 * it is a nudge to think before scrolling on, not an assessment.
 */
export function KnowledgeCheck({ check, number }: { check: Check; number?: number }) {
  const [picked, setPicked] = useState<number | null>(null)
  const id = useId()
  const answered = picked !== null
  const correct = answered && check.options[picked]!.correct
  const title = number ? `خودآزمایی ${toPersianDigits(number)}` : 'خودآزمایی'

  return (
    <section className="callout callout-exercise my-6" aria-labelledby={`${id}-t`} data-knowledge-check>
      <CircleHelp aria-hidden className="callout-icon size-5 shrink-0" />
      <p id={`${id}-t`} className="callout-title">{title}</p>
      <div className="callout-body">
        <div className="text-[1.0625rem] font-bold leading-8"><Markdown inline>{check.question}</Markdown></div>
        <ul className="mt-3 space-y-2" aria-label="گزینه‌ها">
          {check.options.map((o, i) => {
            const isPicked = picked === i
            const show = answered && (isPicked || o.correct)
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={answered}
                  onClick={() => setPicked(i)}
                  aria-pressed={isPicked}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-md border-2 px-3 py-2 text-start transition-colors',
                    !answered && 'border-line-strong bg-surface hover:border-primary hover:bg-primary-soft',
                    answered && !show && 'border-line bg-surface text-muted',
                    show && o.correct && 'border-success bg-success-soft',
                    show && !o.correct && 'border-danger bg-danger-soft',
                  )}
                >
                  <span className="text-sm text-muted">{LETTERS[i]})</span>
                  <span className="min-w-0 flex-1"><Markdown inline>{o.text}</Markdown></span>
                  {show && (o.correct ? <CheckCircle2 aria-hidden className="size-5 shrink-0 text-success" /> : <XCircle aria-hidden className="size-5 shrink-0 text-danger" />)}
                  {show && <span className="sr-only">{o.correct ? 'گزینهٔ درست' : 'گزینهٔ نادرست'}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <div role="status" aria-live="polite" className="mt-3 min-h-6">
          {answered && (
            <div className={cn('flex flex-wrap items-start gap-2 text-[0.95rem] leading-7', correct ? 'text-success' : 'text-danger')}>
              {correct ? <CheckCircle2 aria-hidden className="mt-1 size-5 shrink-0" /> : <XCircle aria-hidden className="mt-1 size-5 shrink-0" />}
              <span className="min-w-0 flex-1">
                <strong>{correct ? 'درست است!' : 'درست نبود.'}</strong>{' '}
                {!correct && <span className="text-ink">گزینهٔ درست با علامت ✓ مشخص شده است.</span>}
                {check.explanation && <span className="block text-ink"><Markdown inline>{check.explanation}</Markdown></span>}
              </span>
            </div>
          )}
        </div>
        {answered && (
          <Button variant="ghost" size="sm" className="mt-1" onClick={() => setPicked(null)}>
            <RotateCcw aria-hidden /> دوباره
          </Button>
        )}
      </div>
    </section>
  )
}
