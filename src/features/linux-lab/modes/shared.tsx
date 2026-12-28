import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { toPersianDigits } from '@/lib/persian'
import type { Difficulty } from '../curriculum/types'

export type LabMode = 'learn' | 'practice' | 'challenge' | 'exam' | 'reference' | 'progress'
/** Lab locations are query strings of one page, so static hosting needs no extra routes. */
export const to = (mode: LabMode, extra: Record<string, string> = {}) => ({ search: `?${new URLSearchParams({ mode, ...extra })}` })

export const difficultyFa: Record<Difficulty, string> = { beginner: 'آسان', intermediate: 'متوسط', advanced: 'سخت' }
export const fa = toPersianDigits

export const Back = ({ mode, children }: { mode: LabMode; children: ReactNode }) => (
  <Link to={to(mode)} className="inline-flex min-h-9 items-center gap-1 text-sm font-medium"><ArrowRight aria-hidden className="size-4" />{children}</Link>
)
export const Loading = () => <p role="status" className="py-16 text-center text-muted">رایانهٔ مجازی روشن می‌شود…</p>

export const Damaged = () => (
  <p role="status" className="rounded-md border border-accent bg-accent-soft px-3 py-2 text-sm">رایانهٔ ذخیره‌شده سالم نبود و یک رایانهٔ تازه ساخته شد. پیشرفت و امتیازهایت سر جایشان هستند.</p>
)
