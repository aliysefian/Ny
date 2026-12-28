import { useEffect, useRef, useState } from 'react'
import type { Objective } from '../curriculum/types'
import { evaluate, type Evaluation } from '../curriculum/validator'
import type { TerminalController } from '../terminal/controller'

/**
 * Re-evaluates objectives after every executed line. `since` hides evidence from earlier tasks.
 * `onDone` fires once, at the moment everything is met.
 */
export function useChecklist(term: TerminalController, objectives: Objective[], since: number, onDone: () => void): Evaluation {
  const [result, setResult] = useState(() => evaluate(objectives, term.machine, since))
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    let current = evaluate(objectives, term.machine, since)
    // A page reload right after the last command must not lose the completion.
    if (current.complete) done.current()
    return term.onRecord(() => {
      const before = current.complete
      current = evaluate(objectives, term.machine, since, current.proven)
      setResult(current)
      if (current.complete && !before) done.current()
    })
  }, [term, objectives, since])
  return result
}
