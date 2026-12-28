import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { explain, type Explanation } from '../engine/assist'
import type { Machine } from '../engine/machine'
import type { ExecRecord } from '../engine/types'
import { lab, loadMachine, machineKey, removeMachine, saveSnapshot, useLabState } from '../storage/store'
import { TerminalController } from '../terminal/controller'

export const useTerminal = (term: TerminalController) => useSyncExternalStore(term.subscribe, term.getState, term.getState)

export interface LastRun {
  record: ExecRecord
  explanation: Explanation | null
}
export interface LabMachine {
  term: TerminalController
  /** Built now, not restored from storage. */
  fresh: boolean
  /** A stored computer existed but was unusable, so a new one was built. */
  damaged: boolean
}

/**
 * One persistent virtual computer: restored from storage or built, saved after every change.
 * `scope` names the environment ("practice", "lesson:list-files"); each profile has its own copy.
 */
export function useMachine(scope: string, build: () => Machine) {
  const { profile } = useLabState()
  const key = machineKey(scope, profile.id)
  const [lab_, setLab] = useState<(LabMachine & { key: string }) | null>(null)
  const [last, setLast] = useState<(LastRun & { key: string }) | null>(null)

  const start = useCallback(
    (machine: Machine, fresh: boolean, damaged: boolean) => {
      const term = new TerminalController(machine)
      term.onChange(() => void saveSnapshot(key, machine.snapshot()))
      term.onRecord((record) => {
        const explanation = explain(record, machine)
        lab.record(record, explanation?.code ?? null)
        setLast({ key, record, explanation })
      })
      setLab({ key, term, fresh, damaged })
      return term
    },
    [key],
  )

  // `build` is only needed when nothing is stored, and always describes the same scope.
  useEffect(() => {
    let alive = true
    let term: TerminalController | undefined
    void loadMachine(key).then(({ machine, damaged }) => {
      if (alive) term = start(machine ?? build(), !machine, damaged)
    })
    return () => {
      alive = false
      term?.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, start])

  const current = lab_?.key === key ? lab_ : null
  const reset = useCallback(async () => {
    current?.term.dispose()
    await removeMachine(key)
    setLast(null)
    start(build(), true, false)
  }, [build, current, key, start])

  return { lab: current, last: last?.key === key ? last : null, reset, dismiss: useCallback(() => setLast((l) => l && { ...l, explanation: null }), []) }
}
