import { useSyncExternalStore } from 'react'
import {
  emptyProgress,
  parseProgress,
  serializeExport,
  STORAGE_KEY,
  type Progress,
  type QuizAttempt,
  type RecentItem,
} from './schema'

export type SavedKind = 'savedLessons' | 'savedVideos' | 'savedResources' | 'savedExercises'

interface Snapshot {
  progress: Progress
  /** false when LocalStorage is blocked: progress then only lives until the tab closes. */
  persistent: boolean
  /** true when stored data was unreadable and has been reset. */
  recovered: boolean
}

function readStorage(): Snapshot {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return { progress: emptyProgress(), persistent: true, recovered: false }
    const parsed = parseProgress(raw)
    if (parsed.ok) return { progress: parsed.data, persistent: true, recovered: false }
    return { progress: emptyProgress(), persistent: true, recovered: true }
  } catch {
    return { progress: emptyProgress(), persistent: false, recovered: false }
  }
}

let snapshot: Snapshot = readStorage()
const listeners = new Set<() => void>()

function commit(progress: Progress) {
  let persistent: boolean
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    persistent = true
  } catch {
    persistent = false
  }
  snapshot = { progress, persistent, recovered: false }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      snapshot = readStorage()
      listeners.forEach((l) => l())
    }
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getSnapshot = () => snapshot

/** Prerendered HTML (and the first hydration pass) never contains personal progress. */
const serverSnapshot: Snapshot = { progress: emptyProgress(), persistent: true, recovered: false }
export const useLearning = () => useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot)

/** Test helper: re-read from LocalStorage. */
export function reloadFromStorage() {
  snapshot = readStorage()
  listeners.forEach((l) => l())
}

const toggleIn = (list: string[], id: string, on?: boolean) => {
  const has = list.includes(id)
  const want = on ?? !has
  if (want === has) return list
  return want ? [...list, id] : list.filter((x) => x !== id)
}

export const learning = {
  get: () => snapshot.progress,
  toggleLesson: (id: string, on?: boolean) =>
    commit({ ...snapshot.progress, completedLessons: toggleIn(snapshot.progress.completedLessons, id, on) }),
  toggleVideoDone: (id: string, on?: boolean) =>
    commit({ ...snapshot.progress, completedVideos: toggleIn(snapshot.progress.completedVideos, id, on) }),
  toggleSaved: (kind: SavedKind, id: string) =>
    commit({ ...snapshot.progress, [kind]: toggleIn(snapshot.progress[kind], id) }),
  setExerciseStep(exerciseId: string, index: number, done: boolean) {
    const current = snapshot.progress.exerciseSteps[exerciseId] ?? []
    const next = done ? [...new Set([...current, index])].sort((a, b) => a - b) : current.filter((i) => i !== index)
    commit({ ...snapshot.progress, exerciseSteps: { ...snapshot.progress.exerciseSteps, [exerciseId]: next } })
  },
  resetExercise(exerciseId: string) {
    const { [exerciseId]: _removed, ...rest } = snapshot.progress.exerciseSteps
    commit({ ...snapshot.progress, exerciseSteps: rest })
  },
  addQuizAttempt: (attempt: QuizAttempt) =>
    commit({ ...snapshot.progress, quizAttempts: [...snapshot.progress.quizAttempts, attempt].slice(-200) }),
  visit(kind: RecentItem['kind'], id: string) {
    const rest = snapshot.progress.recent.filter((r) => !(r.kind === kind && r.id === id))
    const [first] = snapshot.progress.recent
    // Avoid writing on every re-render of the same page.
    if (first && first.kind === kind && first.id === id && Date.now() - first.at < 60_000) return
    commit({ ...snapshot.progress, recent: [{ kind, id, at: Date.now() }, ...rest].slice(0, 30) })
  },
  reset: () => commit(emptyProgress()),
  exportJson: () => serializeExport(snapshot.progress),
  importJson(text: string): { ok: true } | { ok: false; error: string } {
    const parsed = parseProgress(text)
    if (!parsed.ok) return parsed
    commit(parsed.data)
    return { ok: true }
  },
}
