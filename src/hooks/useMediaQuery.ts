import { useMemo, useSyncExternalStore } from 'react'

/**
 * Live `matchMedia` value. `serverValue` is used while prerendering and for the first hydration pass,
 * so the markup matches the prerendered HTML; the real value applies right after.
 */
export function useMediaQuery(query: string, serverValue: boolean) {
  const { subscribe, get } = useMemo(() => {
    const supported = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    return {
      subscribe: (on: () => void) => {
        if (!supported()) return () => {}
        const mq = window.matchMedia(query)
        mq.addEventListener?.('change', on)
        return () => mq.removeEventListener?.('change', on)
      },
      get: () => (supported() ? window.matchMedia(query).matches : serverValue),
    }
  }, [query, serverValue])
  return useSyncExternalStore(subscribe, get, () => serverValue)
}
