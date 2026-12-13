import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProgress, parseProgress, STORAGE_KEY } from '@/features/learning-progress/schema'
import { learning, reloadFromStorage } from '@/features/learning-progress/store'

beforeEach(() => {
  localStorage.clear()
  reloadFromStorage()
})

describe('learning progress store', () => {
  it('persists completed lessons and survives a reload', () => {
    learning.toggleLesson('binary-numbers')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).completedLessons).toEqual(['binary-numbers'])
    reloadFromStorage()
    expect(learning.get().completedLessons).toEqual(['binary-numbers'])
    learning.toggleLesson('binary-numbers')
    expect(learning.get().completedLessons).toEqual([])
  })
  it('tracks exercise steps, saved items, quiz attempts and recent visits', () => {
    learning.setExerciseStep('e1', 2, true)
    learning.setExerciseStep('e1', 0, true)
    learning.setExerciseStep('e1', 2, false)
    expect(learning.get().exerciseSteps.e1).toEqual([0])
    learning.toggleSaved('savedResources', 'r1')
    expect(learning.get().savedResources).toEqual(['r1'])
    learning.addQuizAttempt({ quizId: 'q', at: 1, correct: 3, total: 4 })
    expect(learning.get().quizAttempts).toHaveLength(1)
    learning.visit('lesson', 'a')
    learning.visit('video', 'b')
    learning.visit('lesson', 'a')
    expect(learning.get().recent.map((r) => r.id)).toEqual(['a', 'b'])
  })
  it('recovers from corrupted storage without throwing', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(() => reloadFromStorage()).not.toThrow()
    expect(learning.get()).toEqual(emptyProgress())
  })
  it('keeps working in memory when storage is unavailable', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => learning.toggleLesson('x')).not.toThrow()
    expect(learning.get().completedLessons).toEqual(['x'])
    spy.mockRestore()
  })
  it('exports and re-imports progress', () => {
    learning.toggleLesson('a')
    const json = learning.exportJson()
    learning.reset()
    expect(learning.get().completedLessons).toEqual([])
    expect(learning.importJson(json)).toEqual({ ok: true })
    expect(learning.get().completedLessons).toEqual(['a'])
  })
})

describe('imported progress validation', () => {
  const valid = JSON.stringify(emptyProgress())
  it('accepts valid data', () => expect(parseProgress(valid).ok).toBe(true))
  it('rejects non-JSON, wrong versions and wrong shapes', () => {
    expect(parseProgress('hello').ok).toBe(false)
    expect(parseProgress('[]').ok).toBe(false)
    expect(parseProgress(JSON.stringify({ ...emptyProgress(), version: 99 })).ok).toBe(false)
    expect(parseProgress(JSON.stringify({ ...emptyProgress(), completedLessons: [1, 2] })).ok).toBe(false)
    expect(parseProgress(JSON.stringify({ ...emptyProgress(), exerciseSteps: { a: [-1] } })).ok).toBe(false)
  })
  it('migrates a version-1 file by adding lesson bookmarks', () => {
    const { version: _v, savedLessons: _s, ...v1 } = emptyProgress()
    const r = parseProgress(JSON.stringify({ ...v1, version: 1, completedLessons: ['a'] }))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.version).toBe(2)
      expect(r.data.savedLessons).toEqual([])
      expect(r.data.completedLessons).toEqual(['a'])
    }
  })
  it('does not overwrite existing progress when the import is invalid', () => {
    learning.toggleLesson('keep')
    const r = learning.importJson('{"version":1}')
    expect(r.ok).toBe(false)
    expect(learning.get().completedLessons).toEqual(['keep'])
  })
})
