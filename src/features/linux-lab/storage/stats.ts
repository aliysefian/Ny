import { challenges, getChallenge } from '../curriculum/challenges'
import { exams } from '../curriculum/exams'
import { lessons, lessonsOf } from '../curriculum/lessons'
import { textbook } from '../curriculum/textbook'
import type { Lesson } from '../curriculum/types'
import type { Progress } from './schema'

/*
 * Everything here is computed from completions, never stored: repeating a lesson, a challenge or a command
 * can not earn anything twice.
 */
export const LESSON_XP = 10
export const challengeXp = (id: string, hints: number) => Math.round((getChallenge(id)?.rewards.xp ?? 0) * (hints >= 3 ? 0.5 : 1))
export const isLessonDone = (p: Progress, id: string) => p.lessons[id]?.doneAt !== undefined
export const isChallengeDone = (p: Progress, id: string) => p.challenges[id]?.doneAt !== undefined
export const bestExam = (p: Progress, examId: string) => Math.max(0, ...p.exams.filter((e) => e.examId === examId).map((e) => Math.round((e.score / e.total) * 100)))

export function xp(p: Progress): number {
  const fromLessons = lessons.filter((l) => isLessonDone(p, l.id)).length * LESSON_XP
  const fromChallenges = challenges.reduce((s, c) => s + (isChallengeDone(p, c.id) ? challengeXp(c.id, p.challenges[c.id]!.hints) : 0), 0)
  return fromLessons + fromChallenges + exams.reduce((s, e) => s + bestExam(p, e.id), 0)
}
/** Level n needs 60·n·(n−1)/2 points: every level takes a little longer. */
export function level(points: number): { level: number; from: number; to: number } {
  let n = 1
  while (points >= 30 * n * (n + 1)) n++
  return { level: n, from: 30 * n * (n - 1), to: 30 * n * (n + 1) }
}

export function modulePercent(p: Progress, moduleId: string): number {
  const all = [...lessonsOf(moduleId).map((l) => isLessonDone(p, l.id)), ...challenges.filter((c) => c.moduleId === moduleId).map((c) => isChallengeDone(p, c.id))]
  return all.length ? Math.round((all.filter(Boolean).length / all.length) * 100) : 0
}
/** Lessons have a suggested order but none is locked. */
export const nextLesson = (p: Progress): Lesson | undefined => lessons.find((l) => !isLessonDone(p, l.id))

export type Mastery = 'none' | 'seen' | 'practiced' | 'mastered'
export function mastery(p: Progress, command: string): Mastery {
  const c = p.commands[command]
  if (!c?.ok) return c ? 'seen' : 'none'
  return c.ok >= 8 && c.ok / c.runs >= 0.7 ? 'mastered' : c.ok >= 3 ? 'practiced' : 'seen'
}
export const masteryFa: Record<Mastery, string> = { none: 'تمرین نشده', seen: 'آشنا شده', practiced: 'تمرین شده', mastered: 'مسلط' }

export interface Badge {
  id: string
  titleFa: string
  textFa: string
  earned: boolean
}
const ok = (p: Progress, name: string) => (p.commands[name]?.ok ?? 0) > 0
const lessonsDone = (p: Progress, ids: string[]) => ids.every((id) => isLessonDone(p, id))
export function badges(p: Progress): Badge[] {
  const done = challenges.filter((c) => isChallengeDone(p, c.id)).length
  return [
    { id: 'first', titleFa: 'اولین دستور', textFa: 'یک دستور را با موفقیت اجرا کن.', earned: Object.values(p.commands).some((c) => c.ok > 0) },
    { id: 'explorer', titleFa: 'کاشف پوشه‌ها', textFa: 'هر سه درس مسیرها و پوشه‌ها را کامل کن.', earned: lessonsDone(p, lessonsOf('m03').map((l) => l.id)) },
    { id: 'terminal', titleFa: 'استاد ترمینال', textFa: 'همهٔ دستورهای کتاب درسی را با موفقیت اجرا کن.', earned: textbook.every((t) => ok(p, t.name)) },
    { id: 'editor', titleFa: 'ویرایشگر فایل', textFa: 'درس‌های نانو و یک چالش ویرایش را کامل کن.', earned: lessonsDone(p, lessonsOf('m06').map((l) => l.id)) && ['first-document', 'fix-config', 'clean-guest-list'].some((id) => isChallengeDone(p, id)) },
    { id: 'admin', titleFa: 'مدیر سیستم', textFa: 'چالش «مدیر سیستم شو» را حل کن.', earned: isChallengeDone(p, 'become-admin') },
    { id: 'permissions', titleFa: 'متخصص دسترسی‌ها', textFa: 'سه چالش سطح دسترسی را حل کن.', earned: ['private-file', 'run-the-script', 'locked-folder'].every((id) => isChallengeDone(p, id)) },
    { id: 'champion', titleFa: 'قهرمان خط فرمان', textFa: '۲۵ چالش را حل کن و در آزمون نهایی حداقل ۸۰ بگیر.', earned: done >= 25 && bestExam(p, 'full') >= 80 },
  ]
}
