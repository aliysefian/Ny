import { useSyncExternalStore } from 'react'
import { Machine } from '../engine/machine'
import type { ExecRecord } from '../engine/types'
import { getCommand } from '../engine/commands'
import { loadMachine, removeMachine, removeMachines, saveSnapshot } from './idb'
import {
  defaultSettings, emptyProgress, EXPORT_APP, EXPORT_VERSION, examSessionSchema, parseExport, parseProgress, profilesSchema, settingsSchema,
  type ExamAttempt, type ExamSession, type Profile, type Profiles, type Progress, type Settings,
} from './schema'

/*
 * Separate records, so one damaged entry never takes the others with it:
 *   …:settings            this device
 *   …:profiles            list of local profiles and the active one
 *   …:progress:<profile>  progress of one profile
 *   …:exam:<profile>      exam that is being taken
 * Virtual computers are in IndexedDB (idb.ts).
 */
const PREFIX = 'ny-portal:linux-lab:'
const key = {
  settings: `${PREFIX}settings`,
  profiles: `${PREFIX}profiles`,
  progress: (id: string) => `${PREFIX}progress:${id}`,
  exam: (id: string) => `${PREFIX}exam:${id}`,
}

export interface LabState {
  settings: Settings
  profiles: Profiles
  profile: Profile
  progress: Progress
  /** false: storage is blocked or full, so progress lasts until the page closes. */
  persistent: boolean
  /** true: stored progress was unreadable; a copy was kept and the profile started fresh. */
  recovered: boolean
}

let persistent = true
let recovered = false
function read(k: string): unknown {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(k)
  } catch {
    persistent = false
    return undefined
  }
  if (raw === null) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}
function write(k: string, value: unknown) {
  try {
    window.localStorage.setItem(k, JSON.stringify(value))
    persistent = true
  } catch {
    persistent = false
  }
}
function drop(k: string) {
  try {
    window.localStorage.removeItem(k)
  } catch {
    persistent = false
  }
}

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
const newProfile = (name: string, avatar: Profile['avatar']): Profile => ({ id: newId(), name: name.trim().slice(0, 40) || 'هنرجو', avatar, createdAt: Date.now() })

function readProgress(id: string): Progress {
  const raw = read(key.progress(id))
  if (raw === undefined) return emptyProgress()
  const parsed = parseProgress(raw)
  if (parsed) return parsed
  // Keep the unreadable data for a teacher to look at; it is overwritten by the next damaged copy only.
  try {
    window.localStorage.setItem(`${PREFIX}damaged`, window.localStorage.getItem(key.progress(id)) ?? '')
  } catch {
    /* storage is full */
  }
  recovered = true
  return emptyProgress()
}

function readAll(): LabState {
  recovered = false
  const settings = settingsSchema.safeParse(read(key.settings))
  const stored = profilesSchema.safeParse(read(key.profiles))
  let profiles: Profiles
  if (stored.success && stored.data.list.some((p) => p.id === stored.data.current)) profiles = stored.data
  else {
    const guest = newProfile('هنرجو', 'bird')
    profiles = { version: 1, current: guest.id, list: [guest] }
    write(key.profiles, profiles)
  }
  const profile = profiles.list.find((p) => p.id === profiles.current)!
  const progress = readProgress(profile.id)
  return { settings: settings.success ? settings.data : defaultSettings, profiles, profile, progress, persistent, recovered }
}

let state: LabState | undefined
const listeners = new Set<() => void>()
/** Read lazily: this module may be imported long before the lab is opened. */
const get = (): LabState => (state ??= readAll())
function set(change: Partial<LabState>) {
  state = { ...get(), ...change, persistent }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (state && (e.key === null || e.key.startsWith(PREFIX))) {
      state = readAll()
      listeners.forEach((l) => l())
    }
  })

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useLabState = () => useSyncExternalStore(subscribe, get, get)

function commit(progress: Progress) {
  write(key.progress(get().profile.id), progress)
  set({ progress, recovered: false })
}
function commitProfiles(profiles: Profiles) {
  write(key.profiles, profiles)
  const profile = profiles.list.find((p) => p.id === profiles.current)!
  set({ profiles, profile, progress: profile.id === get().profile.id ? get().progress : readProgress(profile.id), recovered })
}
const touch = (p: Progress, kind: Progress['recent'][number]['kind'], id: string): Progress['recent'] =>
  [{ kind, id, at: Date.now() }, ...p.recent.filter((r) => r.kind !== kind || r.id !== id)].slice(0, 20)

export const machineKey = (scope: string, profileId = get().profile.id) => `${profileId}:${scope}`

export const lab = {
  get,
  /** Test helper: forget the in-memory copy. */
  reload() {
    state = readAll()
    listeners.forEach((l) => l())
  },
  setSettings(change: Partial<Settings>) {
    const settings = { ...get().settings, ...change }
    write(key.settings, settings)
    set({ settings })
  },

  /* ----------------------------------------------------------- progress */
  record(r: ExecRecord, mistake: string | null) {
    const p = get().progress
    const commands = { ...p.commands }
    for (const t of r.commands) {
      const name = t.name.split('/').at(-1)!
      if (!getCommand(name)) continue
      const c = commands[name] ?? { runs: 0, ok: 0 }
      commands[name] = { runs: c.runs + 1, ok: c.ok + (t.exit === 0 ? 1 : 0) }
    }
    commit({ ...p, commands, mistakes: mistake ? { ...p.mistakes, [mistake]: (p.mistakes[mistake] ?? 0) + 1 } : p.mistakes })
  },
  setLessonTask(id: string, task: number, total: number) {
    const p = get().progress
    const before = p.lessons[id]
    const doneAt = before?.doneAt ?? (task >= total ? Date.now() : undefined)
    commit({ ...p, lessons: { ...p.lessons, [id]: { task, ...(doneAt ? { doneAt } : {}) } }, recent: touch(p, 'lesson', id) })
  },
  updateChallenge(id: string, change: { hint?: number; reset?: boolean; done?: boolean }) {
    const p = get().progress
    const c = p.challenges[id] ?? { hints: 0, resets: 0 }
    const finished = c.doneAt !== undefined
    const opened = !finished && change.hint !== undefined && change.hint > c.hints
    commit({
      ...p,
      hintsUsed: p.hintsUsed + (opened ? 1 : 0),
      challenges: {
        ...p.challenges,
        [id]: {
          ...c,
          hints: opened ? change.hint! : c.hints,
          resets: c.resets + (change.reset && !finished ? 1 : 0),
          ...(change.done && !finished ? { doneAt: Date.now() } : {}),
        },
      },
      recent: touch(p, 'challenge', id),
    })
  },
  countHint() {
    const p = get().progress
    commit({ ...p, hintsUsed: p.hintsUsed + 1 })
  },
  addExam(attempt: ExamAttempt) {
    const p = get().progress
    commit({ ...p, exams: [...p.exams, attempt].slice(-100), recent: touch(p, 'exam', attempt.examId) })
  },
  addActiveTime(seconds: number) {
    const p = get().progress
    commit({ ...p, activeSeconds: p.activeSeconds + seconds })
  },
  resetProgress() {
    const { id } = get().profile
    commit(emptyProgress())
    drop(key.exam(id))
    return removeMachines(`${id}:`)
  },

  /* --------------------------------------------------------------- exam */
  examSession(): ExamSession | null {
    const parsed = examSessionSchema.safeParse(read(key.exam(get().profile.id)))
    return parsed.success ? parsed.data : null
  },
  setExamSession(session: ExamSession | null) {
    const k = key.exam(get().profile.id)
    if (session) write(k, session)
    else drop(k)
    set({})
  },

  /* ----------------------------------------------------------- profiles */
  createProfile(name: string, avatar: Profile['avatar']): boolean {
    const { profiles } = get()
    if (profiles.list.length >= 20) return false
    const p = newProfile(name, avatar)
    commitProfiles({ ...profiles, current: p.id, list: [...profiles.list, p] })
    return true
  },
  editProfile(id: string, change: Partial<Pick<Profile, 'name' | 'avatar'>>) {
    const { profiles } = get()
    const name = change.name?.trim().slice(0, 40)
    commitProfiles({ ...profiles, list: profiles.list.map((p) => (p.id === id ? { ...p, ...change, name: name || p.name } : p)) })
  },
  switchProfile(id: string) {
    const { profiles } = get()
    if (profiles.list.some((p) => p.id === id)) commitProfiles({ ...profiles, current: id })
  },
  async deleteProfile(id: string) {
    const { profiles } = get()
    let list = profiles.list.filter((p) => p.id !== id)
    if (!list.length) list = [newProfile('هنرجو', 'bird')]
    commitProfiles({ ...profiles, current: list.some((p) => p.id === profiles.current) ? profiles.current : list[0]!.id, list })
    drop(key.progress(id))
    drop(key.exam(id))
    await removeMachines(`${id}:`)
  },
  async exportProfile(): Promise<string> {
    const { profile, progress } = get()
    const { machine } = await loadMachine(machineKey('practice', profile.id))
    return JSON.stringify({ app: EXPORT_APP, version: EXPORT_VERSION, exportedAt: new Date().toISOString(), profile: { name: profile.name, avatar: profile.avatar }, progress, practice: machine?.snapshot() ?? null })
  },
  /** Always creates a new profile, so importing can never overwrite someone's progress. */
  async importProfile(json: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
    const parsed = parseExport(json)
    if (!parsed.ok) return parsed
    const { name, avatar, progress, practice } = parsed.data
    if (practice && !Machine.restore(practice)) return { ok: false, error: 'رایانهٔ مجازی ذخیره‌شده در این فایل سالم نیست؛ چیزی وارد نشد.' }
    const { profiles } = get()
    if (profiles.list.length >= 20) return { ok: false, error: 'تعداد نمایه‌ها به سقف ۲۰ رسیده است. اول یکی را حذف کن.' }
    const p = newProfile(name, avatar)
    write(key.progress(p.id), progress)
    if (practice) await saveSnapshot(machineKey('practice', p.id), practice)
    commitProfiles({ ...profiles, current: p.id, list: [...profiles.list, p] })
    return { ok: true, name: p.name }
  },
}
export { loadMachine, removeMachine, saveSnapshot }
