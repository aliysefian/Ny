import { Lightbulb } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toPersianDigits } from '@/lib/persian'
import type { Hints as HintTexts } from '../curriculum/types'
import { Mixed } from './RichText'

const LABELS = ['راهنمای مفهومی', 'راهنمای ساختار', 'نمونهٔ کامل']

/** Three hints, opened one at a time: idea, syntax, full example. */
export function Hints({ hints, shown, onShow, warning }: { hints: HintTexts; shown: number; onShow: (level: number) => void; warning?: string }) {
  return (
    <div className="space-y-2" data-testid="hints">
      <ol className="space-y-2" aria-live="polite">
        {hints.slice(0, shown).map((h, i) => (
          <li key={i} className="rounded-sm border-s-4 border-accent bg-accent-soft px-3 py-1.5 text-sm leading-7"><strong>{LABELS[i]}: </strong><Mixed>{h}</Mixed></li>
        ))}
      </ol>
      {shown < 3 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onShow(shown + 1)}><Lightbulb aria-hidden />{shown ? `راهنمای بعدی (${toPersianDigits(shown + 1)} از ۳)` : 'یک راهنمایی بده'}</Button>
          {shown === 2 && warning && <span className="text-xs text-muted">{warning}</span>}
        </div>
      )}
    </div>
  )
}
