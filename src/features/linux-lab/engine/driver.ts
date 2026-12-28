import type { Machine } from './machine'
import { Interrupt, type ExecRecord } from './types'

/**
 * What a scripted student does when a command asks for something: text to type, null for Ctrl+D,
 * an edit in nano, or Ctrl+C.
 */
export type Answer = string | null | { edit: (text: string) => string } | { text: string; saveAs?: string } | 'INTERRUPT'
export type Step = string | { run: string; answers: Answer[] }

export interface RunResult {
  output: string
  record: ExecRecord | null
}

/** Runs one line to completion without a user interface. Unanswered prompts get end-of-input; waiting takes no time. */
export function runLine(m: Machine, step: Step): RunResult {
  const { run, answers } = typeof step === 'string' ? { run: step, answers: [] as Answer[] } : step
  const queue = [...answers]
  const before = m.onOutput
  let output = ''
  m.onOutput = (t) => void (output += t)
  try {
    const gen = m.execute(run)
    let state = gen.next()
    while (!state.done) {
      const request = state.value
      if (request.type === 'pager') output += request.text
      if (request.type === 'live') output += request.render()
      if (request.type === 'editor') {
        const a = queue.shift()
        if (a && typeof a === 'object') {
          const path = 'saveAs' in a && a.saveAs ? a.saveAs : request.path
          const saved = request.save(path, 'edit' in a ? a.edit(request.content) : a.text)
          if (!saved.ok) output += `[ ${saved.error} ]\n`
        }
        state = gen.next(null)
      } else if (queue[0] === 'INTERRUPT') {
        queue.shift()
        state = gen.throw(new Interrupt())
      } else if (request.type === 'input') {
        const a = queue.shift()
        output += request.prompt + (typeof a === 'string' && !request.secret ? a : '') + '\n'
        state = gen.next(typeof a === 'string' ? a : null)
      } else state = gen.next(null)
    }
    return { output, record: state.value }
  } finally {
    m.onOutput = before
  }
}

export const runSteps = (m: Machine, steps: Step[]): RunResult[] => steps.map((s) => runLine(m, s))
