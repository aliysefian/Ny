import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { baseNames, convertNumber, explainConversionSteps, type Base } from '../lib/number-systems'
import { toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'

const bases: Base[] = [2, 8, 10, 16]
const placeholders: Record<Base, string> = { 2: '1011', 8: '13', 10: '11', 16: 'B' }
const DEFAULT = { base: 10 as Base, input: '13', target: 2 as Base }

export default function NumberConverter() {
  const [base, setBase] = useState<Base>(DEFAULT.base)
  const [input, setInput] = useState(DEFAULT.input)
  const [target, setTarget] = useState<Base>(DEFAULT.target)
  const id = useId()
  const result = input.trim() ? convertNumber(input, base) : null
  const effectiveTarget = target === base ? bases.find((b) => b !== base)! : target
  const steps = result?.ok ? explainConversionSteps(result.value, base, effectiveTarget, input) : null

  const reset = () => {
    setBase(DEFAULT.base)
    setInput(DEFAULT.input)
    setTarget(DEFAULT.target)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 font-bold">عدد را در کدام مبنا وارد می‌کنی؟</legend>
          <div className="grid grid-cols-2 gap-2">
            {bases.map((b) => (
              <label
                key={b}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary',
                  base === b ? 'border-primary' : 'border-line-strong',
                )}
              >
                <input type="radio" name={`${id}-base`} checked={base === b} onChange={() => setBase(b)} className="accent-primary" />
                {baseNames[b]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor={`${id}-input`} className="mb-1 block font-bold">
            عدد
          </label>
          <input
            id={`${id}-input`}
            dir="ltr"
            inputMode={base === 16 ? 'text' : 'numeric'}
            autoComplete="off"
            spellCheck={false}
            className="field ltr font-mono text-lg"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholders[base]}
            aria-invalid={result?.ok === false}
            aria-describedby={`${id}-msg`}
          />
          <p id={`${id}-msg`} role="status" className={cn('mt-1 min-h-6 text-sm', result?.ok === false ? 'font-medium text-danger' : 'text-muted')}>
            {result?.ok === false ? `⚠ ${result.error}` : 'رقم‌های فارسی هم قبول است. مثلاً ۲۵ یا 1A.'}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={reset}>
          <RotateCcw aria-hidden /> بازنشانی
        </Button>
      </div>

      <div aria-live="polite">
        <h2 className="mb-2 text-lg font-bold">نتیجه</h2>
        {result?.ok && steps ? (
          <>
            <dl className="divide-y divide-line rounded-md border border-line bg-surface">
              {bases.map((b) => (
                <div key={b} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-sm text-muted">{baseNames[b]}</dt>
                  <dd className="ltr font-mono text-lg font-bold break-all">{result.outputs[b]}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5">
              <label htmlFor={`${id}-target`} className="mb-1 block font-bold">
                روش حل برای تبدیل به
              </label>
              <select id={`${id}-target`} className="field mb-3" value={effectiveTarget} onChange={(e) => setTarget(Number(e.target.value) as Base)}>
                {bases.filter((b) => b !== base).map((b) => (
                  <option key={b} value={b}>
                    {baseNames[b]}
                  </option>
                ))}
              </select>
              <div className="rounded-md bg-primary-soft p-4 text-sm leading-7">
                <ol className="list-decimal space-y-1 ps-5 marker:font-bold marker:text-primary">
                  {steps.lines.map((line, i) => (
                    <li key={i} dir="auto" className="[unicode-bidi:plaintext]">
                      {line}
                    </li>
                  ))}
                </ol>
                {steps.division && (
                  <div className="mt-3 overflow-x-auto">
                    <table dir="ltr" className="w-full border-collapse bg-surface text-center font-mono text-sm">
                      <caption className="sr-only">جدول تقسیم‌های متوالی بر {steps.division.base}</caption>
                      <thead>
                        <tr className="bg-primary-soft">
                          <th scope="col" className="border border-line p-2">تقسیم</th>
                          <th scope="col" className="border border-line p-2">خارج‌قسمت</th>
                          <th scope="col" className="border border-line p-2">باقی‌مانده</th>
                        </tr>
                      </thead>
                      <tbody>
                        {steps.division.rows.map((r, i) => (
                          <tr key={i}>
                            <td className="border border-line p-2">{r.dividend} ÷ {r.divisor}</td>
                            <td className="border border-line p-2">{r.quotient}</td>
                            <td className="border border-line p-2 font-bold">{r.remainder}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p dir="auto" className="mt-2 [unicode-bidi:plaintext]">
                      باقی‌مانده‌ها را از پایین به بالا می‌خوانیم: <strong className="ltr font-mono">{steps.division.result}</strong>
                      <span className="text-muted"> (مبنای {toPersianDigits(steps.division.base)})</span>
                    </p>
                  </div>
                )}
                {steps.notes.map((n) => (
                  <p key={n} dir="auto" className="mt-2 [unicode-bidi:plaintext] text-muted">
                    {n}
                  </p>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="rounded-md border border-dashed border-line-strong p-6 text-center text-muted">یک عدد درست وارد کن تا نتیجه اینجا نمایش داده شود.</p>
        )}
      </div>
    </div>
  )
}
