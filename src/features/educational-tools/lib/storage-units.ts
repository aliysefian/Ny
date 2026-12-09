import { toLatinDigits } from '@/lib/persian'

export interface StorageUnit {
  id: string
  label: string
  /** size in bits */
  bits: number
  system: 'base' | 'decimal' | 'binary'
}

const u = (id: string, label: string, bytes: number, system: StorageUnit['system']): StorageUnit => ({ id, label, bits: bytes * 8, system })

export const storageUnits: StorageUnit[] = [
  { id: 'bit', label: 'بیت (bit)', bits: 1, system: 'base' },
  u('B', 'بایت (B)', 1, 'base'),
  u('KB', 'کیلوبایت (KB) = ۱۰۰۰ بایت', 1e3, 'decimal'),
  u('MB', 'مگابایت (MB) = ۱۰۰۰ کیلوبایت', 1e6, 'decimal'),
  u('GB', 'گیگابایت (GB) = ۱۰۰۰ مگابایت', 1e9, 'decimal'),
  u('TB', 'ترابایت (TB) = ۱۰۰۰ گیگابایت', 1e12, 'decimal'),
  u('KiB', 'کیبی‌بایت (KiB) = ۱۰۲۴ بایت', 1024, 'binary'),
  u('MiB', 'مبی‌بایت (MiB) = ۱۰۲۴ KiB', 1024 ** 2, 'binary'),
  u('GiB', 'گیبی‌بایت (GiB) = ۱۰۲۴ MiB', 1024 ** 3, 'binary'),
  u('TiB', 'تبی‌بایت (TiB) = ۱۰۲۴ GiB', 1024 ** 4, 'binary'),
]

export type StorageResult = { ok: true; value: number } | { ok: false; error: string }

export function parseQuantity(raw: string): StorageResult {
  const text = toLatinDigits(raw).replace(/[\s,]/g, '')
  if (!text) return { ok: false, error: 'یک عدد وارد کن.' }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(text)) return { ok: false, error: 'فقط عدد (مثبت) وارد کن.' }
  const n = Number(text)
  if (!Number.isFinite(n)) return { ok: false, error: 'عدد خیلی بزرگ است.' }
  return { ok: true, value: n }
}

export function convertStorage(value: number, from: string, to: string): number {
  const f = storageUnits.find((x) => x.id === from)
  const t = storageUnits.find((x) => x.id === to)
  if (!f || !t) throw new Error('unknown unit')
  return (value * f.bits) / t.bits
}

/** Compact decimal string without scientific notation for normal sizes. */
export function formatQuantity(n: number): string {
  if (n === 0) return '0'
  const abs = Math.abs(n)
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(4)
  return Number(n.toPrecision(10)).toLocaleString('en-US', { maximumFractionDigits: 10, useGrouping: false })
}
