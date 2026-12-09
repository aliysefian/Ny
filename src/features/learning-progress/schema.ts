// zod/mini keeps the runtime bundle small; the full zod build is only used at build time for content.
import * as z from 'zod/mini'

export const STORAGE_KEY = 'ny-portal:learning'
export const SCHEMA_VERSION = 1

const id = z.string().check(z.minLength(1), z.maxLength(120))
const idList = z.array(id).check(z.maxLength(2000))
const count = z.int().check(z.nonnegative())

export const attemptSchema = z.object({
  quizId: id,
  at: count,
  correct: count,
  total: z.int().check(z.positive()),
  seconds: z.optional(count),
})
export type QuizAttempt = z.infer<typeof attemptSchema>

export const recentSchema = z.object({
  kind: z.enum(['lesson', 'video', 'exercise', 'quiz', 'questionSet', 'project', 'tool']),
  id,
  at: count,
})
export type RecentItem = z.infer<typeof recentSchema>

export const progressSchema = z.object({
  version: z.literal(SCHEMA_VERSION),
  completedLessons: idList,
  completedVideos: idList,
  savedVideos: idList,
  savedResources: idList,
  savedExercises: idList,
  /** exerciseId → indexes of completed steps */
  exerciseSteps: z.record(id, z.array(z.int().check(z.nonnegative(), z.maximum(500))).check(z.maxLength(500))),
  quizAttempts: z.array(attemptSchema).check(z.maxLength(200)),
  recent: z.array(recentSchema).check(z.maxLength(30)),
})
export type Progress = z.infer<typeof progressSchema>

export const emptyProgress = (): Progress => ({
  version: SCHEMA_VERSION,
  completedLessons: [],
  completedVideos: [],
  savedVideos: [],
  savedResources: [],
  savedExercises: [],
  exerciseSteps: {},
  quizAttempts: [],
  recent: [],
})

export type ParseResult = { ok: true; data: Progress } | { ok: false; error: string }

/** Validates arbitrary JSON text (from LocalStorage or an imported file). */
export function parseProgress(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'این فایل JSON معتبر نیست.' }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, error: 'ساختار فایل درست نیست.' }
  if ((raw as { version?: unknown }).version !== SCHEMA_VERSION) {
    return { ok: false, error: 'نسخهٔ این فایل پشتیبانی نمی‌شود.' }
  }
  const result = z.safeParse(progressSchema, raw)
  if (!result.success) return { ok: false, error: 'اطلاعات داخل فایل کامل یا درست نیست.' }
  return { ok: true, data: result.data }
}

export const EXPORT_FORMAT = 'ny-portal-learning'

export function serializeExport(progress: Progress): string {
  return JSON.stringify({ ...progress, format: EXPORT_FORMAT, exportedAt: new Date().toISOString() }, null, 2)
}
