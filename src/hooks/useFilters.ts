import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** Filter state lives in the URL (?grade=10&type=mcq) so filtered views can be shared and survive refresh. */
export function useFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()
  const values = Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ''])) as Record<K, string>
  const set = useCallback(
    (key: K, value: string, reset: K[] = []) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set(key, value)
          else next.delete(key)
          reset.forEach((r) => next.delete(r))
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )
  const clear = useCallback(() => setParams({}, { replace: true }), [setParams])
  return { values, set, clear, active: keys.some((k) => values[k]) }
}
