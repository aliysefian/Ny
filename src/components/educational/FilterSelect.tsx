import { useId } from 'react'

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

export function FilterBar({ children, onReset, active }: { children: React.ReactNode; onReset: () => void; active: boolean }) {
  return (
    <form role="search" aria-label="فیلترها" onSubmit={(e) => e.preventDefault()} className="no-print mb-6 rounded-md border border-line bg-surface p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
      {active && (
        <button type="button" onClick={onReset} className="mt-3 min-h-9 text-sm text-primary underline underline-offset-4">
          پاک کردن فیلترها
        </button>
      )}
    </form>
  )
}
