import { describe, expect, it } from 'vitest'
import { formatBytes, formatPersianDate, normalizePersian, toLatinDigits, toPersianDigits } from '@/lib/persian'

describe('normalizePersian', () => {
  it('unifies Arabic and Persian yeh/kaf', () => {
    expect(normalizePersian('كتاب يك')).toBe(normalizePersian('کتاب یک'))
  })
  it('converts Persian and Arabic digits to Latin', () => {
    expect(normalizePersian('پایه ۱۰')).toBe('پایه 10')
    expect(normalizePersian('پایه ١٢')).toBe('پایه 12')
  })
  it('treats ZWNJ as a space and strips tatweel and diacritics', () => {
    expect(normalizePersian('می‌خواهم')).toBe('می خواهم')
    expect(normalizePersian('کــتاب')).toBe('کتاب')
    expect(normalizePersian('عَلی')).toBe('علی')
  })
  it('lowercases english terms and collapses whitespace', () => {
    expect(normalizePersian('  IPv4   Subnet ')).toBe('ipv4 subnet')
  })
})

describe('digits and formatting', () => {
  it('round-trips digits', () => {
    expect(toPersianDigits(1405)).toBe('۱۴۰۵')
    expect(toLatinDigits('۱۲٣')).toBe('123')
  })
  it('formats a Persian (Jalali) date', () => {
    expect(formatPersianDate('2026-03-21')).toContain('۱۴۰۵')
  })
  it('returns an empty string for invalid dates', () => {
    expect(formatPersianDate('nope')).toBe('')
  })
  it('formats byte sizes', () => {
    expect(formatBytes(512)).toContain('بایت')
    expect(formatBytes(2048)).toContain('کیلوبایت')
    expect(formatBytes(5 * 1024 * 1024)).toContain('مگابایت')
  })
})
