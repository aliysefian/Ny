import { useId, useState } from 'react'
import { calculateSubnet } from '../lib/subnet'
import { formatNumber } from '@/lib/persian'
import { cn } from '@/lib/utils'

const examples = ['192.168.1.10/24', '10.0.5.77/28', '172.16.0.1/16', '10.0.0.1/31', '10.0.0.9/32']

export default function SubnetCalculator() {
  const [value, setValue] = useState('192.168.1.10/24')
  const id = useId()
  const result = calculateSubnet(value)
  const rows: [string, string][] = result.ok
    ? [
        ['آدرس شبکه (Network)', result.info.network],
        ['آدرس پخش (Broadcast)', result.info.broadcast ?? 'ندارد'],
        ['ماسک زیرشبکه', result.info.mask],
        ['نشانهٔ CIDR', `/${result.info.cidr}`],
        ['اولین میزبان', result.info.firstHost],
        ['آخرین میزبان', result.info.lastHost],
        ['Wildcard', result.info.wildcard],
      ]
    : []
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div>
        <label htmlFor={`${id}-ip`} className="mb-1 block font-bold">
          آدرس IPv4 با طول پیشوند یا ماسک
        </label>
        <input
          id={`${id}-ip`}
          dir="ltr"
          className="field ltr font-mono text-lg"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="192.168.1.10/24"
          aria-invalid={!result.ok}
          aria-describedby={`${id}-msg`}
        />
        <p id={`${id}-msg`} role="status" className={cn('mt-1 min-h-6 text-sm', !result.ok ? 'font-medium text-danger' : 'text-muted')}>
          {!result.ok ? `⚠ ${result.error}` : 'می‌توانی به‌جای /24 ماسک را هم بنویسی: 192.168.1.10 255.255.255.0'}
        </p>
        <p className="mt-4 mb-1 text-sm font-bold">نمونه‌ها</p>
        <ul className="flex flex-wrap gap-2">
          {examples.map((e) => (
            <li key={e}>
              <button type="button" onClick={() => setValue(e)} className="ltr min-h-9 rounded-md border border-line-strong bg-surface px-3 font-mono text-sm hover:border-primary">
                {e}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div aria-live="polite">
        <h2 className="mb-2 text-lg font-bold">نتیجه</h2>
        {result.ok ? (
          <>
            <dl className="divide-y divide-line rounded-md border border-line bg-surface">
              {rows.map(([k, v]) => (
                <div key={k} className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-2.5">
                  <dt className="text-sm text-muted">{k}</dt>
                  <dd className="ltr font-mono font-bold">{v}</dd>
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-2.5">
                <dt className="text-sm text-muted">تعداد کل آدرس‌ها</dt>
                <dd className="font-bold">{formatNumber(result.info.totalAddresses)}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-2.5">
                <dt className="text-sm text-muted">میزبان قابل‌استفاده</dt>
                <dd className="font-bold">{formatNumber(result.info.usableHosts)}</dd>
              </div>
              <div className="px-4 py-2.5">
                <dt className="mb-1 text-sm text-muted">ماسک در مبنای ۲</dt>
                <dd className="ltr font-mono text-sm break-all">{result.info.maskBinary}</dd>
              </div>
            </dl>
            {result.info.note && (
              <p className="mt-3 rounded-md border-s-4 border-accent bg-accent-soft p-3 text-sm leading-7">
                <strong>حالت خاص: </strong>
                {result.info.note}
              </p>
            )}
          </>
        ) : (
          <p className="rounded-md border border-dashed border-line-strong p-6 text-center text-muted">یک آدرس درست وارد کن تا نتیجه نمایش داده شود.</p>
        )}
      </div>
    </div>
  )
}
