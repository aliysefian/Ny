import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { convertStorage, formatQuantity, parseQuantity, storageUnits } from '../lib/storage-units'
import { cn } from '@/lib/utils'

export default function StorageConverter() {
  const [value, setValue] = useState('500')
  const [unit, setUnit] = useState('GB')
  const id = useId()
  const parsed = parseQuantity(value)

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <div>
            <label htmlFor={`${id}-v`} className="mb-1 block font-bold">مقدار</label>
            <input
              id={`${id}-v`}
              dir="ltr"
              inputMode="decimal"
              className="field ltr font-mono text-lg"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={!parsed.ok}
              aria-describedby={`${id}-msg`}
            />
            <p id={`${id}-msg`} role="status" className={cn('mt-1 min-h-6 text-sm', !parsed.ok ? 'font-medium text-danger' : 'text-muted')}>
              {!parsed.ok ? `⚠ ${parsed.error}` : 'عدد اعشاری هم قبول است (مثلاً 1.5).'}
            </p>
          </div>
          <div>
            <label htmlFor={`${id}-u`} className="mb-1 block font-bold">واحد</label>
            <select id={`${id}-u`} className="field" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {storageUnits.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </select>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setValue('500')
              setUnit('GB')
            }}
          >
            <RotateCcw aria-hidden /> بازنشانی
          </Button>
        </div>
        <div aria-live="polite">
          <h2 className="mb-2 text-lg font-bold">برابر است با</h2>
          {parsed.ok ? (
            <dl className="divide-y divide-line rounded-md border border-line bg-surface">
              {storageUnits.map((u) => (
                <div key={u.id} className={cn('flex items-center justify-between gap-3 px-4 py-2', u.id === unit && 'bg-primary-soft')}>
                  <dt className="ltr text-sm font-bold">{u.id}</dt>
                  <dd className="ltr font-mono break-all">{formatQuantity(convertStorage(parsed.value, unit, u.id))}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="rounded-md border border-dashed border-line-strong p-6 text-center text-muted">یک مقدار درست وارد کن.</p>
          )}
        </div>
      </div>
      <section className="rounded-md bg-accent-soft p-4 leading-8">
        <h2 className="mb-1 font-bold">چرا KB و KiB فرق دارند؟</h2>
        <p>
          پیشوندهای <strong>KB، MB، GB و TB</strong> بر اساس توان‌های ۱۰ هستند (۱ KB = ۱۰۰۰ بایت) و سازندگان دیسک و حافظه از آن‌ها استفاده می‌کنند.
          پیشوندهای <strong>KiB، MiB، GiB و TiB</strong> بر اساس توان‌های ۲ هستند (۱ KiB = ۱۰۲۴ بایت) و رایانه‌ها واقعاً با همین‌ها کار می‌کنند.
          برای همین یک دیسک «۵۰۰ گیگابایتی» در ویندوز حدود ۴۶۶ گیگابایت نشان داده می‌شود: ویندوز واحد GiB را با نام «GB» نمایش می‌دهد.
        </p>
      </section>
    </div>
  )
}
