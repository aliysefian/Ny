// zod/mini, like the rest of the site: everything read back from the browser or a file is checked before use.
import * as z from 'zod/mini'
import { LIMITS } from '../engine/limits'
import { SNAPSHOT_VERSION, type MachineSnapshot } from '../engine/machine'

const id = z.string().check(z.minLength(1), z.maxLength(120))
const count = z.int().check(z.nonnegative())
const text = z.string().check(z.maxLength(LIMITS.fileBytes))
const short = z.string().check(z.maxLength(LIMITS.pathLength))

/* --------------------------------------------------------------- settings */
export const settingsSchema = z.object({
  version: z.literal(1),
  terminalTheme: z.enum(['dark', 'light', 'site']),
  fontSize: z.int().check(z.minimum(12), z.maximum(24)),
  /** Persian explanations after a failed command (never shown in exams). */
  assist: z.boolean(),
  noticeSeen: z.boolean(),
  /** Width of the guide panel in percent. */
  split: z.number().check(z.minimum(20), z.maximum(65)),
  toolsOpen: z.boolean(),
})
export type Settings = z.infer<typeof settingsSchema>
export const defaultSettings: Settings = { version: 1, terminalTheme: 'dark', fontSize: 15, assist: true, noticeSeen: false, split: 36, toolsOpen: true }

/* --------------------------------------------------------------- profiles */
export const AVATARS = ['bird', 'cat', 'rocket', 'star', 'laptop', 'leaf', 'fish', 'ghost'] as const
export const profileSchema = z.object({
  id,
  name: z.string().check(z.trim(), z.minLength(1), z.maxLength(40)),
  avatar: z.enum(AVATARS),
  createdAt: count,
})
export type Profile = z.infer<typeof profileSchema>
export const profilesSchema = z.object({
  version: z.literal(1),
  current: id,
  list: z.array(profileSchema).check(z.minLength(1), z.maxLength(20)),
})
export type Profiles = z.infer<typeof profilesSchema>

/* --------------------------------------------------------------- progress */
export const PROGRESS_VERSION = 2
export const examAttemptSchema = z.object({
  examId: id,
  seed: count,
  at: count,
  seconds: count,
  score: count,
  total: z.int().check(z.positive()),
  hintsUsed: count,
  timedOut: z.boolean(),
  tasks: z.array(z.object({ id, titleFa: short, points: count, earned: count, met: z.array(z.boolean()).check(z.maxLength(20)) })).check(z.maxLength(30)),
})
export type ExamAttempt = z.infer<typeof examAttemptSchema>
export const progressSchema = z.object({
  version: z.literal(PROGRESS_VERSION),
  /** `task`: how many tasks of the current run are done. */
  lessons: z.record(id, z.object({ task: count, doneAt: z.optional(count) })),
  /** `hints`: highest hint level opened before the first completion. */
  challenges: z.record(id, z.object({ hints: z.int().check(z.minimum(0), z.maximum(3)), resets: count, doneAt: z.optional(count) })),
  commands: z.record(id, z.object({ runs: count, ok: count })),
  mistakes: z.record(id, count),
  hintsUsed: count,
  exams: z.array(examAttemptSchema).check(z.maxLength(100)),
  recent: z.array(z.object({ kind: z.enum(['lesson', 'challenge', 'exam']), id, at: count })).check(z.maxLength(20)),
  activeSeconds: count,
})
export type Progress = z.infer<typeof progressSchema>
export const emptyProgress = (): Progress => ({
  version: PROGRESS_VERSION, lessons: {}, challenges: {}, commands: {}, mistakes: {}, hintsUsed: 0, exams: [], recent: [], activeSeconds: 0,
})

/** Upgrades stored progress one version at a time; null when it comes from a newer or unknown version. */
export function migrateProgress(raw: Record<string, unknown>): Record<string, unknown> | null {
  let data = raw
  // v1 had no active time and no hint counter.
  if (data.version === 1) data = { hintsUsed: 0, activeSeconds: 0, ...data, version: 2 }
  return data.version === PROGRESS_VERSION ? data : null
}
export function parseProgress(value: unknown): Progress | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const migrated = migrateProgress(value as Record<string, unknown>)
  const parsed = migrated && progressSchema.safeParse(migrated)
  return parsed?.success ? parsed.data : null
}

/* ----------------------------------------------------------- running exam */
export const examSessionSchema = z.object({
  version: z.literal(1),
  examId: id,
  seed: count,
  startedAt: count,
  timed: z.boolean(),
  hintsAllowed: z.boolean(),
  hints: z.array(count).check(z.maxLength(30)),
})
export type ExamSession = z.infer<typeof examSessionSchema>

/* --------------------------------------------------------------- machines */
const userState = z.object({ user: short, cwd: short, depth: count })
const issue = z.object({ kind: short, command: short, detail: z.optional(text) })
const strings = z.record(z.string(), text)
const snapshotSchema = z.object({
  version: z.literal(SNAPSHOT_VERSION),
  fs: z.object({
    seq: count,
    nodes: z.array(
      z.object({
        id: z.string().check(z.regex(/^n\d{1,9}$/)),
        name: z.string().check(z.maxLength(LIMITS.nameLength)),
        type: z.enum(['file', 'directory', 'symlink']),
        owner: short,
        group: short,
        permissions: z.int().check(z.minimum(0), z.maximum(0o7777)),
        content: z.optional(text),
        target: z.optional(short),
        createdAt: z.number(),
        modifiedAt: z.number(),
        children: z.optional(z.array(z.string())),
        parent: z.nullable(z.string()),
        special: z.optional(z.literal('null')),
      }),
    ).check(z.maxLength(LIMITS.nodes + 1)),
  }),
  sessions: z.array(
    z.object({
      user: short, kind: z.enum(['login', 'su', 'sudo', 'bash']), login: z.boolean(), cwd: short, prevCwd: z.nullable(short),
      env: strings, exported: z.array(short), aliases: strings, umask: count,
      history: z.array(text).check(z.maxLength(LIMITS.history)), lastExit: z.int(),
    }),
  ).check(z.minLength(1), z.maxLength(LIMITS.sessions + 1)),
  processes: z.object({
    list: z.array(z.object({
      pid: count, ppid: count, user: short, command: short, cpu: z.number(), rss: z.number(), startedAt: z.number(),
      endsAt: z.optional(z.number()), stubborn: z.optional(z.boolean()), tty: short, job: z.optional(count),
    })).check(z.maxLength(LIMITS.processes)),
    next: count,
  }),
  net: z.object({
    interfaces: z.record(z.string(), z.object({ up: z.boolean(), ip: short, mac: short })),
    hosts: z.array(z.object({ name: short, ip: short, rtt: z.number(), hops: z.array(short), down: z.optional(z.boolean()) })).check(z.maxLength(50)),
    listening: z.array(z.object({ port: count, address: short, process: short })).check(z.maxLength(50)),
  }),
  log: z.array(
    z.object({
      seq: count, line: text, at: z.number(), exit: z.int(),
      commands: z.array(z.object({
        name: text, argv: z.array(text), raw: text, exit: z.int(), user: short, cwd: short, sudo: z.boolean(), stdout: text, stderr: text, issues: z.array(issue),
      })),
      pipelines: z.array(z.array(count)),
      events: z.array(z.object({
        type: z.enum(['create', 'modify', 'delete', 'chmod', 'chown', 'move', 'copy']), path: short, from: z.optional(short),
        nodeType: z.enum(['file', 'directory', 'symlink']), before: z.optional(count), after: z.optional(count),
      })),
      issues: z.array(issue), before: userState, after: userState, redirects: z.array(z.object({ path: short, append: z.boolean() })),
    }),
  ).check(z.maxLength(LIMITS.log)),
  hostname: short,
  bootedAt: z.number(),
  closed: z.boolean(),
})
/** Checks the shape only; Machine.restore checks that the file tree itself is consistent. */
export function parseSnapshot(value: unknown): MachineSnapshot | null {
  const parsed = snapshotSchema.safeParse(value)
  return parsed.success ? (parsed.data as MachineSnapshot) : null
}

/* ------------------------------------------------------------ export file */
export const EXPORT_APP = 'ny-linux-lab'
export const EXPORT_VERSION = 1
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024
export interface ExportFile {
  name: string
  avatar: Profile['avatar']
  progress: Progress
  practice: MachineSnapshot | null
}
export function parseExport(json: string): { ok: true; data: ExportFile } | { ok: false; error: string } {
  if (json.length > MAX_IMPORT_BYTES) return { ok: false, error: 'این فایل بزرگ‌تر از حد مجاز است.' }
  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(json) as Record<string, unknown>
  } catch {
    return { ok: false, error: 'این فایل JSON معتبر نیست.' }
  }
  if (typeof raw !== 'object' || raw === null || raw.app !== EXPORT_APP) return { ok: false, error: 'این فایل، خروجی آزمایشگاه لینوکس نیست.' }
  if (raw.version !== EXPORT_VERSION) return { ok: false, error: 'نسخهٔ این فایل پشتیبانی نمی‌شود.' }
  const head = z.object({ name: profileSchema.shape.name, avatar: profileSchema.shape.avatar }).safeParse(raw.profile)
  const progress = parseProgress(raw.progress)
  if (!head.success || !progress) return { ok: false, error: 'اطلاعات این فایل کامل یا سالم نیست؛ چیزی وارد نشد.' }
  const practice = raw.practice == null ? null : parseSnapshot(raw.practice)
  if (raw.practice != null && !practice) return { ok: false, error: 'رایانهٔ مجازی ذخیره‌شده در این فایل سالم نیست؛ چیزی وارد نشد.' }
  return { ok: true, data: { ...head.data, progress, practice } }
}
