import { describe, expect, it } from 'vitest'
import { buildMachine } from '@/features/linux-lab/curriculum/build'
import { challenges, environments } from '@/features/linux-lab/curriculum/challenges'
import { buildPaper, exams, gradeExam } from '@/features/linux-lab/curriculum/exams'
import { getLesson, lessons, lessonsOf } from '@/features/linux-lab/curriculum/lessons'
import { modules } from '@/features/linux-lab/curriculum/modules'
import { textbook } from '@/features/linux-lab/curriculum/textbook'
import { evaluate, isEvidence, verifyStart } from '@/features/linux-lab/curriculum/validator'
import { commands, getCommand } from '@/features/linux-lab/engine/commands'
import { runLine, runSteps } from '@/features/linux-lab/engine/driver'

const NOW = Date.UTC(2026, 0, 31, 9)
const now = () => NOW
const unique = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length)

describe('coverage', () => {
  it('has 15 modules, each with a lesson, and unique ids', () => {
    expect(modules).toHaveLength(15)
    for (const m of modules) expect(lessonsOf(m.id).length, m.id).toBeGreaterThan(0)
    unique(lessons.map((l) => l.id))
    unique(challenges.map((c) => c.id))
    unique(commands.map((c) => c.name))
  })
  it('has at least 40 challenges and 50 commands', () => {
    expect(challenges.length).toBeGreaterThanOrEqual(40)
    expect(commands.length).toBeGreaterThanOrEqual(50)
    for (const c of challenges) expect(modules.some((m) => m.id === c.moduleId), c.id).toBe(true)
  })
  it('covers all 21 textbook entries with a lesson, a task, a challenge and documentation', () => {
    expect(textbook).toHaveLength(21)
    for (const t of textbook) {
      const lesson = getLesson(t.lessonId)
      expect(lesson, t.command).toBeDefined()
      expect(lesson!.commands, t.command).toContain(t.name)
      expect(lesson!.tasks.length, t.command).toBeGreaterThan(0)
      expect(t.challengeIds.length, t.command).toBeGreaterThan(0)
      for (const id of t.challengeIds) expect(challenges.some((c) => c.id === id), id).toBe(true)
      const def = getCommand(t.name)!
      expect(def.textbook, t.command).toBe(true)
      expect(def.fa.desc && def.usage && def.examples.length && def.mistakes?.length, t.command).toBeTruthy()
    }
  })
  it('only refers to commands and modules that exist', () => {
    for (const l of lessons) for (const c of l.commands) expect(getCommand(c), `${l.id}: ${c}`).toBeDefined()
    for (const c of commands) {
      expect(modules.some((m) => m.id === c.module), c.name).toBe(true)
      for (const r of c.related ?? []) expect(getCommand(r), `${c.name} → ${r}`).toBeDefined()
    }
  })
  it('uses every starting computer', () => {
    const used = new Set(challenges.map((c) => c.initialEnvironmentId))
    for (const id of used) expect(environments[id], id).toBeDefined()
    expect(Object.keys(environments).filter((id) => !used.has(id))).toEqual([])
  })
})

describe('lessons', () => {
  it.each(lessons.map((l) => [l.id, l] as const))('%s is solvable and its demo works', (_, lesson) => {
    const m = buildMachine(lesson.environment, now)
    for (const [i, task] of lesson.tasks.entries()) {
      const since = m.log.at(-1)?.seq ?? 0
      expect(evaluate(task.objectives, m, since).complete, `task ${i} before`).toBe(false)
      const out = runSteps(m, task.solution)
      const r = evaluate(task.objectives, m, since)
      expect(r.complete, `task ${i}: ${JSON.stringify(r.met)}\n${out.map((o) => o.output).join('\n')}`).toBe(true)
    }
    const d = buildMachine(lesson.environment, now)
    for (const step of lesson.demo) {
      const { record, output } = runLine(d, step.run)
      expect(record?.exit === 127 || output.includes('command not found'), `${JSON.stringify(step.run)}\n${output}`).toBe(/not found|پیدا|غلط|خطا/.test(step.fa) && record?.exit === 127)
    }
  })
})

describe('challenges', () => {
  it.each(challenges.map((c) => [c.id, c] as const))('%s starts open and every solution works', (_, c) => {
    expect(verifyStart(c.objectives, buildMachine(environments[c.initialEnvironmentId], now))).toEqual([])
    for (const solution of c.solutions) {
      const m = buildMachine(environments[c.initialEnvironmentId], now)
      const since = m.log.at(-1)?.seq ?? 0
      const out = runSteps(m, solution)
      const r = evaluate(c.objectives, m, since)
      expect(r.complete, `${JSON.stringify(r.met)}\n${out.map((o) => o.output).join('\n')}`).toBe(true)
    }
  })
  it.each(challenges.map((c) => [c.id, c] as const))('%s rejects unrelated and unfinished work', (_, c) => {
    const m = buildMachine(environments[c.initialEnvironmentId], now)
    runSteps(m, ['echo hello', 'ls /', 'true'])
    expect(evaluate(c.objectives, m).complete).toBe(false)
    // Leaving out the last step of the first solution must not be enough.
    const partial = buildMachine(environments[c.initialEnvironmentId], now)
    runSteps(partial, c.solutions[0]!.slice(0, -1))
    expect(evaluate(c.objectives, partial).complete).toBe(false)
  })

  const wrong: [string, string[]][] = [
    ['calendar-detective', ['cal 3 2027', 'echo Sun']],
    ['organize-school', ['mkdir -p linux network programming school']],
    ['private-file', ['chmod 600 diary.txt public.txt']],
    ['create-backup', ['mkdir backup', 'mv website backup/']],
    ['careful-cleanup', ['rm -r *']],
    ['careful-cleanup', ['rm t* *.tmp', 'rm -r old-build']],
    ['bind-the-book', ['cat ch1.txt ch2.txt ch3.txt > book.txt', 'echo "The End" > book.txt']],
    ['biggest-file', ['mv reports/* big/']],
    ['student-records', ['grep Network records.csv > count.txt']],
    ['top-three', ['sort -t, -k4 records.csv | head -n 3 > top.txt']],
    ['full-disk', ['du -h', 'rm -r .cache Documents']],
    ['team-folder', ['sudo groupadd project']],
    ['unique-emails', ['uniq emails.txt > unique.txt']],
    ['nested-shells', ['exit']],
    ['strange-owner', ['ls -la shared', 'echo student > owner.txt']],
    ['first-document', ['echo "My first Linux exercise" > student.txt']],
  ]
  it.each(wrong)('%s rejects a plausible wrong answer', (id, steps) => {
    const c = challenges.find((x) => x.id === id)!
    const m = buildMachine(environments[c.initialEnvironmentId], now)
    runSteps(m, steps)
    expect(evaluate(c.objectives, m).complete).toBe(false)
  })
  it('gives three different hints, the last one being the full example', () => {
    for (const c of challenges) expect(new Set(c.hints).size, c.id).toBe(3)
    for (const l of lessons) for (const t of l.tasks) expect(new Set(t.hints).size, l.id).toBe(3)
  })
})

describe('exams', () => {
  const seeds = Array.from({ length: 25 }, (_, i) => 1000 + i * 7919)
  it.each(exams.map((e) => [e.id, e] as const))('%s: every paper is solvable and starts at zero', (_, exam) => {
    for (const seed of seeds) {
      const paper = buildPaper(exam, seed)
      expect(paper.tasks).toHaveLength(exam.core + exam.extra)
      const m = buildMachine(paper.environment, now)
      expect(gradeExam(paper, m).score, `seed ${seed}`).toBe(0)
      const out = paper.tasks.flatMap((t) => runSteps(m, t.solution))
      const result = gradeExam(paper, m)
      expect(result.percent, `seed ${seed}: ${JSON.stringify(result.tasks.filter((t) => t.earned < t.points))}\n${out.map((o) => o.output).join('')}`).toBe(100)
    }
  })
  it('is reproducible per seed and differs between seeds', () => {
    const e = exams[1]!
    const key = (s: number) => JSON.stringify(buildPaper(e, s).tasks.map((t) => t.textFa))
    expect(key(5)).toBe(key(5))
    expect(new Set(seeds.map(key)).size).toBeGreaterThan(20)
  })
  it('gives partial credit', () => {
    const paper = buildPaper(exams[1]!, 42)
    const m = buildMachine(paper.environment, now)
    runSteps(m, paper.tasks[0]!.solution)
    const r = gradeExam(paper, m)
    expect(r.tasks[0]!.earned).toBe(r.tasks[0]!.points)
    expect(r.percent).toBeGreaterThan(0)
    expect(r.percent).toBeLessThan(100)
  })
})

describe('validator', () => {
  it('keeps evidence but follows the current state for everything else', () => {
    const m = buildMachine({}, now)
    const objectives = [
      { type: 'command_executed', command: 'mkdir', textFa: '' },
      { type: 'directory_exists', path: '/home/student/a', textFa: '' },
    ] as const
    runLine(m, 'mkdir a')
    const first = evaluate([...objectives], m)
    expect(first.complete).toBe(true)
    runLine(m, 'rmdir a')
    const later = evaluate([...objectives], m, 99, first.proven)
    expect(later.met).toEqual([true, false])
    expect(isEvidence(objectives[0])).toBe(true)
  })
  it('accepts every spelling of an option', () => {
    for (const cmd of ['ls -la', 'ls -a -l', 'ls --all -l', 'ls -l -A -a']) {
      const m = buildMachine({}, now)
      runLine(m, cmd)
      expect(evaluate([{ type: 'command_executed', command: 'ls', options: ['l', 'a'], textFa: '' }], m).complete, cmd).toBe(true)
    }
  })
})
