const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

/** Latin digits → Persian digits, for display only. */
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d)
}

/** Persian/Arabic digits → Latin digits, for parsing user input. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[٫]/g, '.')
    .replace(/[٬،]/g, ',')
}

/**
 * Normalises text so that searches match regardless of Arabic/Persian letter variants,
 * digit systems, diacritics, ZWNJ or letter case.
 */
export function normalizePersian(value: string): string {
  return toLatinDigits(value.normalize('NFKC'))
    .replace(/[يىئ]/g, 'ی')
    .replace(/[كڪ]/g, 'ک')
    .replace(/[\u0629\u06C0]/g, 'ه')
    .replace(/[\u0623\u0625\u0622\u0671]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // harakat, dagger alif, tatweel
    .replace(/\u200C|\u200D|\u200E|\u200F/g, ' ') // ZWNJ & friends act as spaces
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export const formatNumber = (n: number): string =>
  toPersianDigits(new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, '٬'))

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' })

/** ISO date (YYYY-MM-DD) or timestamp → Persian (Jalali) date. */
export function formatPersianDate(value: string | number | Date): string {
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return dateFormatter.format(date)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${formatNumber(bytes)} بایت`
  if (bytes < 1024 * 1024) return `${formatNumber(Math.round(bytes / 1024))} کیلوبایت`
  return `${formatNumber(Math.round((bytes / 1024 / 1024) * 10) / 10)} مگابایت`
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${formatNumber(minutes)} دقیقه`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${formatNumber(h)} ساعت و ${formatNumber(m)} دقیقه` : `${formatNumber(h)} ساعت`
}
