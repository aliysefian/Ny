import { toLatinDigits } from '@/lib/persian'

export type Base = 2 | 8 | 10 | 16

export const baseNames: Record<Base, string> = { 2: 'دودویی (مبنای ۲)', 8: 'هشت‌هشتی (مبنای ۸)', 10: 'دهدهی (مبنای ۱۰)', 16: 'شانزدهی (مبنای ۱۶)' }

const DIGITS = '0123456789ABCDEF'

export type ConvertResult =
  | { ok: true; value: bigint; outputs: Record<Base, string> }
  | { ok: false; error: string }

const prefixes: Partial<Record<Base, RegExp>> = { 2: /^0b/i, 8: /^0o/i, 16: /^0x/i }

/** Converts a non-negative integer written in `from` into all four bases. */
export function convertNumber(raw: string, from: Base): ConvertResult {
  let text = toLatinDigits(raw).replace(/[\s_,]/g, '').toUpperCase()
  const prefix = prefixes[from]
  if (prefix) text = text.replace(prefix, '')
  if (!text) return { ok: false, error: 'یک عدد وارد کن.' }
  if (text.startsWith('-')) return { ok: false, error: 'در این ابزار فقط عددهای صحیح و بدون علامت منفی پشتیبانی می‌شوند.' }
  const allowed = DIGITS.slice(0, from)
  for (const ch of text) {
    if (!allowed.includes(ch)) {
      return {
        ok: false,
        error:
          from === 10
            ? `«${ch}» رقم دهدهی نیست. فقط رقم‌های ۰ تا ۹ مجاز است.`
            : `«${ch}» در مبنای ${from} مجاز نیست. رقم‌های مجاز: ${allowed.split('').join('، ')}.`,
      }
    }
  }
  if (text.length > 64) return { ok: false, error: 'عدد خیلی بزرگ است (حداکثر ۶۴ رقم).' }
  let value = 0n
  const b = BigInt(from)
  for (const ch of text) value = value * b + BigInt(DIGITS.indexOf(ch))
  return {
    ok: true,
    value,
    outputs: { 2: value.toString(2), 8: value.toString(8), 10: value.toString(10), 16: value.toString(16).toUpperCase() },
  }
}

/** Human-readable working for the conversion (kept short for large numbers). */
export function explainConversion(value: bigint, from: Base, to: Base, input: string): string[] {
  if (from === to) return ['مبنای ورودی و خروجی یکی است، پس عدد تغییری نمی‌کند.']
  const lines: string[] = []
  let decimal = value
  const clean = toLatinDigits(input).replace(/[\s_,]/g, '').toUpperCase().replace(prefixes[from] ?? /$^/, '')
  if (from !== 10) {
    if (clean.length <= 16) {
      const terms = clean.split('').map((ch, i) => `${DIGITS.indexOf(ch)}×${from}^${clean.length - 1 - i}`)
      lines.push(`ابتدا به دهدهی می‌بریم: ${terms.join(' + ')} = ${value.toString(10)}`)
    } else lines.push(`ابتدا هر رقم را در ارزش مکانی‌اش (توان‌های ${from}) ضرب و جمع می‌کنیم: ${value.toString(10)}`)
  }
  if (to !== 10) {
    if (decimal === 0n) lines.push('عدد صفر در همهٔ مبناها صفر است.')
    else if (decimal < 1000000n) {
      lines.push(`حالا ${decimal.toString(10)} را مدام بر ${to} تقسیم می‌کنیم و باقی‌مانده‌ها را از آخر به اول می‌خوانیم:`)
      const rows: string[] = []
      const t = BigInt(to)
      while (decimal > 0n) {
        const r = decimal % t
        rows.push(`${decimal} ÷ ${to} = ${decimal / t}  (باقی‌مانده ${DIGITS[Number(r)]})`)
        decimal /= t
      }
      lines.push(...rows)
    } else lines.push(`عدد را مدام بر ${to} تقسیم می‌کنیم و باقی‌مانده‌ها را از آخر به اول می‌خوانیم.`)
  }
  if (from === 2 && (to === 8 || to === 16)) {
    const group = to === 8 ? 3 : 4
    lines.push(`نکته: در مبنای ۲ هر ${group} بیت یک رقم مبنای ${to} می‌شود، پس می‌توانی مستقیم گروه‌بندی کنی.`)
  }
  return lines
}

export interface DivisionRow {
  dividend: string
  divisor: number
  quotient: string
  remainder: string
}

export interface ConversionSteps {
  /** Numbered sentences shown before the table. */
  lines: string[]
  /** Repeated-division table (only for small numbers). */
  division?: { rows: DivisionRow[]; result: string; base: Base }
  /** Extra tips shown after. */
  notes: string[]
}

/** Structured version of explainConversion, so the UI can render the division as a real table. */
export function explainConversionSteps(value: bigint, from: Base, to: Base, input: string): ConversionSteps {
  if (from === to) return { lines: ['مبنای ورودی و خروجی یکی است، پس عدد تغییری نمی‌کند.'], notes: [] }
  const lines: string[] = []
  const notes: string[] = []
  let division: ConversionSteps['division']
  const clean = toLatinDigits(input).replace(/[\s_,]/g, '').toUpperCase().replace(prefixes[from] ?? /$^/, '')
  if (from !== 10) {
    if (clean.length <= 16) {
      const terms = clean.split('').map((ch, i) => `${DIGITS.indexOf(ch)}×${from}^${clean.length - 1 - i}`)
      lines.push(`ابتدا به دهدهی می‌بریم: هر رقم را در ارزش مکانی‌اش ضرب و جمع می‌کنیم: ${terms.join(' + ')} = ${value.toString(10)}`)
    } else lines.push(`ابتدا هر رقم را در ارزش مکانی‌اش (توان‌های ${from}) ضرب و جمع می‌کنیم تا دهدهی به دست آید: ${value.toString(10)}`)
  }
  if (to !== 10) {
    if (value === 0n) lines.push('عدد صفر در همهٔ مبناها صفر است.')
    else {
      lines.push(`حالا ${value.toString(10)} را مدام بر ${to} تقسیم می‌کنیم و باقی‌مانده‌ها را از آخر به اول می‌خوانیم.`)
      const rows: DivisionRow[] = []
      const t = BigInt(to)
      let d = value
      while (d > 0n && rows.length <= 12) {
        rows.push({ dividend: d.toString(10), divisor: to, quotient: (d / t).toString(10), remainder: DIGITS[Number(d % t)]! })
        d /= t
      }
      if (rows.length <= 12) division = { rows, result: value.toString(to).toUpperCase(), base: to }
      else lines.push('عدد بزرگ است و جدول تقسیم طولانی می‌شود؛ روش همان است.')
    }
  }
  if (from === 2 && (to === 8 || to === 16)) {
    const group = to === 8 ? 3 : 4
    notes.push(`نکته: در مبنای ۲ هر ${group} بیت یک رقم مبنای ${to} می‌شود، پس می‌توانی مستقیم گروه‌بندی کنی.`)
  }
  if ((from === 8 || from === 16) && to === 2) {
    const group = from === 8 ? 3 : 4
    notes.push(`نکته: هر رقم مبنای ${from} دقیقاً ${group} بیت می‌شود، پس می‌توانی رقم‌به‌رقم تبدیل کنی.`)
  }
  return { lines, division, notes }
}
