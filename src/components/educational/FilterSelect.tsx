import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  allLabel?: string
  disabled?: boolean
}

/** Native select: reliable on mobile, keyboard accessible and causes no layout shift when opened. */
export function FilterSelect({ label, value, onChange, options, allLabel = 'همه', disabled }: Props) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-bold">
        {label}
      </label>
      <select id={id} className="field" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export interface FilterChip {
  key: string
  label: string
  value: string
  onRemove: () => void
}

/** Active filters as removable chips; each chip names the filter so screen readers hear "حذف فیلتر پایه: دهم". */
export function FilterChips({ chips, onClear }: { chips: FilterChip[]; onClear: () => void }) {
  if (!chips.length) return null
  return (
    <ul aria-label="فیلترهای فعال" className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <li key={c.key}>
          <span className="inline-flex min-h-9 items-center gap-1 rounded-md border border-primary/40 bg-primary-soft ps-3 pe-1 text-sm font-medium text-primary-dark">
            <span>
              {c.label}: {c.value}
            </span>
            <button type="button" onClick={c.onRemove} aria-label={`حذف فیلتر ${c.label}: ${c.value}`} className="grid size-7 place-items-center rounded-sm hover:bg-primary/15">
              <X aria-hidden className="size-4" />
            </button>
          </span>
        </li>
      ))}
      <li>
        <button type="button" onClick={onClear} className="min-h-9 px-1 text-sm text-primary underline underline-offset-4">
          پاک کردن همه
        </button>
      </li>
    </ul>
  )
}

const useMinWidth = (px: number) => {
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(`(min-width: ${px}px)`).matches : true))
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(`(min-width: ${px}px)`)
    const on = () => setMatches(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [px])
  return matches
}

/**
 * Filter panel. Always expanded on md+; on phones it collapses behind a «فیلترها» button
 * that announces how many filters are active, so the list of results stays near the top.
 */
export function FilterBar({
  children,
  onReset,
  active,
  activeCount = 0,
  chips,
  search,
  extra,
}: {
  children: React.ReactNode
  onReset: () => void
  active: boolean
  activeCount?: number
  chips?: FilterChip[]
  /** Optional full-width search row rendered above the selects. */
  search?: React.ReactNode
  /** Optional row rendered below the selects (e.g. checkboxes). */
  extra?: React.ReactNode
}) {
  const desktop = useMinWidth(768)
  const [open, setOpen] = useState(false)
  const expanded = desktop || open
  const panelId = useId()
  return (
    <form role="search" aria-label="فیلترها" onSubmit={(e) => e.preventDefault()} className="no-print mb-6 rounded-md border border-line bg-surface p-4">
      {search}
      {!desktop && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className={cn('flex min-h-11 w-full items-center gap-2 rounded-md border border-line-strong px-3 text-start font-bold', search && 'mt-3')}
        >
          <SlidersHorizontal aria-hidden className="size-5 text-primary" />
          فیلترها{activeCount > 0 && ` (${toPersianDigits(activeCount)} فعال)`}
          <ChevronDown aria-hidden className={cn('ms-auto size-5 transition-transform', open && 'rotate-180')} />
        </button>
      )}
      <div id={panelId} hidden={!expanded} className={cn(!desktop && 'mt-3')}>
        <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3', search && 'mt-3')}>{children}</div>
        {extra && <div className="mt-3">{extra}</div>}
      </div>
      {chips && chips.length > 0 ? (
        <div className="mt-4">
          <FilterChips chips={chips} onClear={onReset} />
        </div>
      ) : (
        active && (
          <button type="button" onClick={onReset} className="mt-3 min-h-9 text-sm text-primary underline underline-offset-4">
            پاک کردن فیلترها
          </button>
        )
      )}
    </form>
  )
}
