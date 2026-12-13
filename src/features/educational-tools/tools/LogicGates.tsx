import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { toPersianDigits } from '@/lib/persian'
import { evaluateGate, gates, truthTable, type Gate } from '../lib/logic-gates'
import { cn } from '@/lib/utils'

function GateSymbol({ gate, a, b, out }: { gate: Gate; a: boolean; b: boolean; out: boolean }) {
  const inverted = gate === 'NAND' || gate === 'NOR' || gate === 'NOT'
  const body =
    gate === 'AND' || gate === 'NAND'
      ? 'M30 10 H70 A30 30 0 0 1 70 70 H30 Z'
      : gate === 'NOT'
        ? 'M30 10 L90 40 L30 70 Z'
        : 'M30 10 Q70 10 100 40 Q70 70 30 70 Q50 40 30 10 Z'
  const outX = gate === 'NOT' ? 90 : gate === 'AND' || gate === 'NAND' ? 100 : 100
  const wire = (on: boolean) => ({ stroke: on ? 'var(--color-primary)' : 'var(--color-line-strong)', strokeWidth: on ? 4 : 2.5, strokeDasharray: on ? undefined : '5 4' })
  return (
    <svg viewBox="0 0 200 80" className="h-28 w-full max-w-sm" style={{ direction: 'ltr' }} role="img" aria-label={`گیت ${gate} با ورودی A=${a ? 1 : 0}${gate === 'NOT' ? '' : ` و B=${b ? 1 : 0}`} و خروجی ${out ? 1 : 0}`}>
      {gate === 'NOT' ? (
        <line x1="5" y1="40" x2="30" y2="40" {...wire(a)} />
      ) : (
        <>
          <line x1="5" y1="25" x2="32" y2="25" {...wire(a)} />
          <line x1="5" y1="55" x2="32" y2="55" {...wire(b)} />
        </>
      )}
      <path d={body} fill="var(--color-primary-soft)" stroke="var(--color-primary-dark)" strokeWidth="3" strokeLinejoin="round" />
      {gate === 'XOR' && <path d="M22 10 Q42 40 22 70" fill="none" stroke="var(--color-primary-dark)" strokeWidth="3" />}
      {inverted && <circle cx={outX + 6} cy="40" r="6" fill="var(--color-surface)" stroke="var(--color-primary-dark)" strokeWidth="3" />}
      <line x1={outX + (inverted ? 12 : 0)} y1="40" x2="195" y2="40" {...wire(out)} />
      <text x="5" y="15" fontSize="12" fill="var(--color-muted)">A</text>
      {gate !== 'NOT' && <text x="5" y="75" fontSize="12" fill="var(--color-muted)">B</text>}
      <text x="180" y="32" fontSize="12" fill="var(--color-muted)">Q</text>
    </svg>
  )
}

function BitToggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={cn('flex min-h-14 items-center gap-3 rounded-md border-2 px-4 text-start', value ? 'border-primary bg-primary text-primary-fg' : 'border-line-strong bg-surface')}
    >
      <span className="font-bold">ورودی {label}</span>
      <span className="ltr ms-auto font-mono text-2xl font-bold">{value ? 1 : 0}</span>
      <span className="sr-only">{value ? 'روشن' : 'خاموش'}</span>
    </button>
  )
}

export default function LogicGates() {
  const [gate, setGate] = useState<Gate>('AND')
  const [a, setA] = useState(false)
  const [b, setB] = useState(false)
  const id = useId()
  const info = gates.find((g) => g.id === gate)!
  const out = evaluateGate(gate, a, b)
  const table = truthTable(gate)
  const bit = (v: boolean) => toPersianDigits(v ? 1 : 0)
  const sentence =
    info.inputs === 1
      ? `وقتی A=${bit(a)} است، خروجی گیت ${gate} برابر ${bit(out)} (${out ? 'روشن' : 'خاموش'}) است.`
      : `وقتی A=${bit(a)} و B=${bit(b)} است، خروجی گیت ${gate} برابر ${bit(out)} (${out ? 'روشن' : 'خاموش'}) است.`
  const reset = () => {
    setGate('AND')
    setA(false)
    setB(false)
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-2 flex w-full items-center justify-between gap-3 font-bold">
          گیت را انتخاب کن
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {gates.map((g) => (
            <label
              key={g.id}
              className={cn(
                'flex min-h-11 cursor-pointer items-center justify-center rounded-md border px-2 text-center text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary',
                'border-line-strong',
              )}
            >
              <input type="radio" name={`${id}-gate`} className="sr-only" checked={gate === g.id} onChange={() => setGate(g.id)} />
              {g.label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-muted">{info.description}</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <BitToggle label="A" value={a} onChange={setA} />
          {info.inputs === 2 && <BitToggle label="B" value={b} onChange={setB} />}
          <div aria-live="polite" className={cn('rounded-md border-2 px-4 py-3', out ? 'border-primary-dark bg-primary-soft' : 'border-line-strong bg-surface')}>
            <div className="flex min-h-8 items-center justify-between">
              <span className="font-bold">خروجی</span>
              <span className="ltr font-mono text-2xl font-bold">
                {out ? 1 : 0} <span className="font-sans text-base font-medium">({out ? 'روشن' : 'خاموش'})</span>
              </span>
            </div>
            <p className="mt-1 text-[0.95rem] leading-7 text-muted">{sentence}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw aria-hidden /> بازنشانی
          </Button>
          <GateSymbol gate={gate} a={a} b={b} out={out} />
        </div>
        <div>
          <h2 className="mb-2 text-lg font-bold">جدول درستی</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center">
              <caption className="sr-only">جدول درستی گیت {gate}</caption>
              <thead>
                <tr className="bg-primary-soft">
                  <th scope="col" className="border border-line p-2">A</th>
                  {info.inputs === 2 && <th scope="col" className="border border-line p-2">B</th>}
                  <th scope="col" className="border border-line p-2">خروجی</th>
                </tr>
              </thead>
              <tbody className="ltr font-mono text-lg">
                {table.map((r, i) => {
                  const current = (r.a === 1) === a && (info.inputs === 1 || (r.b === 1) === b)
                  return (
                    <tr key={i} aria-current={current ? 'true' : undefined} className={cn(current && 'bg-accent-soft font-bold')}>
                      <td className="border border-line p-2">{r.a}</td>
                      {info.inputs === 2 && <td className="border border-line p-2">{r.b}</td>}
                      <td className="border border-line p-2">{r.out}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-muted">سطری که با ورودی‌های فعلی می‌خواند، پررنگ شده است.</p>
        </div>
      </div>
    </div>
  )
}
