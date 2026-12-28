import { beforeEach, describe, expect, it } from 'vitest'
import { challenges } from '@/features/linux-lab/curriculum/challenges'
import { lessons } from '@/features/linux-lab/curriculum/lessons'
import { runLine } from '@/features/linux-lab/engine/driver'
import { createMachine } from '@/features/linux-lab/engine/initial'
import { loadMachine, removeMachines, saveSnapshot } from '@/features/linux-lab/storage/idb'
import { emptyProgress, parseExport, parseProgress, parseSnapshot } from '@/features/linux-lab/storage/schema'
import { badges, level, mastery, nextLesson, xp } from '@/features/linux-lab/storage/stats'
import { lab, machineKey } from '@/features/linux-lab/storage/store'

beforeEach(() => lab.reload())
const file = '/home/student/note.txt'
const machineWithNote = () => {
  const m = createMachine()
  runLine(m, 'echo mine > note.txt')
  return m
}

describe('progress', () => {
  it('counts XP from completions, so repeating earns nothing', () => {
    const c = challenges[0]!
    lab.updateChallenge(c.id, { done: true })
    lab.setLessonTask('current-path', 3, 3)
    const points = xp(lab.get().progress)
    expect(points).toBe(c.rewards.xp + 10)
    lab.updateChallenge(c.id, { done: true })
    lab.setLessonTask('current-path', 0, 3)
    lab.setLessonTask('current-path', 3, 3)
    expect(xp(lab.get().progress)).toBe(points)
  })
  it('halves a challenge solved with the full answer, and ignores hints opened later', () => {
    const c = challenges[0]!
    lab.updateChallenge(c.id, { hint: 3 })
    lab.updateChallenge(c.id, { done: true })
    expect(xp(lab.get().progress)).toBe(Math.round(c.rewards.xp / 2))
    const d = challenges[1]!
    lab.updateChallenge(d.id, { done: true })
    lab.updateChallenge(d.id, { hint: 3 })
    expect(lab.get().progress.challenges[d.id]!.hints).toBe(0)
  })
  it('tracks commands, mistakes and mastery', () => {
    const m = createMachine()
    for (const line of ['ls', 'ls', 'ls /none', 'ls', 'nope']) lab.record(runLine(m, line).record!, line === 'nope' ? 'typo' : null)
    const p = lab.get().progress
    expect(p.commands).toEqual({ ls: { runs: 4, ok: 3 } })
    expect(p.mistakes).toEqual({ typo: 1 })
    expect(mastery(p, 'ls')).toBe('practiced')
    expect(badges(p).find((b) => b.id === 'first')!.earned).toBe(true)
  })
  it('recommends the first unfinished lesson', () => {
    expect(nextLesson(emptyProgress())).toBe(lessons[0])
    lab.setLessonTask(lessons[0]!.id, 9, 1)
    expect(nextLesson(lab.get().progress)).toBe(lessons[1])
  })
  it('has growing levels', () => {
    expect([0, 59, 60, 179, 180].map((n) => level(n).level)).toEqual([1, 1, 2, 2, 3])
  })
  it('migrates version 1 and refuses newer versions', () => {
    const { activeSeconds: _a, hintsUsed: _h, ...old } = emptyProgress()
    expect(parseProgress({ ...old, version: 1 })).toEqual(emptyProgress())
    expect(parseProgress({ ...emptyProgress(), version: 99 })).toBeNull()
  })
  it('recovers from damaged storage without losing the other records', () => {
    lab.setSettings({ fontSize: 20 })
    const { id } = lab.get().profile
    localStorage.setItem(`ny-portal:linux-lab:progress:${id}`, '{broken')
    lab.reload()
    expect(lab.get()).toMatchObject({ recovered: true, progress: emptyProgress(), settings: { fontSize: 20 } })
    expect(lab.get().profile.id).toBe(id)
    expect(localStorage.getItem('ny-portal:linux-lab:damaged')).toBe('{broken')
  })
})

describe('profiles', () => {
  it('keeps progress apart', () => {
    lab.updateChallenge('who-am-i', { done: true })
    const first = lab.get().profile.id
    lab.createProfile('سارا', 'cat')
    expect(lab.get().progress).toEqual(emptyProgress())
    lab.switchProfile(first)
    expect(lab.get().progress.challenges['who-am-i']!.doneAt).toBeDefined()
  })
  it('deletes only the chosen profile and always leaves one', async () => {
    const first = lab.get().profile.id
    lab.createProfile('سارا', 'cat')
    const second = lab.get().profile.id
    await saveSnapshot(machineKey('practice', first), machineWithNote().snapshot())
    await lab.deleteProfile(second)
    expect(lab.get().profile.id).toBe(first)
    expect((await loadMachine(machineKey('practice', first))).machine?.fs.peek(file)?.content).toBe('mine\n')
    await lab.deleteProfile(first)
    expect(lab.get().profiles.list).toHaveLength(1)
    expect((await loadMachine(machineKey('practice', first))).machine).toBeNull()
  })
  it('exports and imports everything as a new profile', async () => {
    lab.updateChallenge('who-am-i', { done: true })
    await saveSnapshot(machineKey('practice'), machineWithNote().snapshot())
    const json = await lab.exportProfile()
    const before = lab.get().profile.id
    expect(await lab.importProfile(json)).toMatchObject({ ok: true })
    expect(lab.get().profile.id).not.toBe(before)
    expect(lab.get().progress.challenges['who-am-i']!.doneAt).toBeDefined()
    expect((await loadMachine(machineKey('practice'))).machine?.fs.peek(file)?.content).toBe('mine\n')
  })
  it('refuses foreign, newer and damaged files without changing anything', async () => {
    const good = JSON.parse(await lab.exportProfile()) as Record<string, unknown>
    const before = JSON.stringify(lab.get().profiles)
    const practice = createMachine().snapshot()
    practice.fs.nodes.pop()
    for (const bad of ['no', '[]', '{}', JSON.stringify({ ...good, version: 2 }), JSON.stringify({ ...good, progress: { version: 2 } }), JSON.stringify({ ...good, practice }), JSON.stringify({ ...good, profile: { name: '', avatar: 'cat' } })])
      expect((await lab.importProfile(bad)).ok, bad.slice(0, 40)).toBe(false)
    expect(JSON.stringify(lab.get().profiles)).toBe(before)
    expect(parseExport('x'.repeat(9 * 1024 * 1024)).ok).toBe(false)
  })
})

describe('virtual computers', () => {
  it('accepts its own snapshots, also after JSON', () => {
    const s = machineWithNote().snapshot()
    expect(parseSnapshot(JSON.parse(JSON.stringify(s)))).toEqual(JSON.parse(JSON.stringify(s)))
  })
  it('accepts snapshots of every kind of event', () => {
    const m = createMachine()
    for (const l of ['mkdir a', 'touch a/b', 'cp a/b c', 'mv c d', 'chmod 600 d', 'rm d', 'ls none | wc -l', 'echo x > y', 'ln -s y z', 'sleep 5 &', 'alias x=ls', 'export A=1', 'foo', 'bash', 'exit', 'exit']) runLine(m, l)
    expect(parseSnapshot(m.snapshot())).not.toBeNull()
  })
  it('reports damaged data instead of failing', async () => {
    const s = createMachine().snapshot()
    s.fs.nodes.pop()
    await saveSnapshot('x:practice', s)
    expect(await loadMachine('x:practice')).toEqual({ machine: null, damaged: true })
    await removeMachines('x:')
    expect(await loadMachine('x:practice')).toEqual({ machine: null, damaged: false })
  })
})
