import { useEffect } from 'react'
import { learning } from '@/features/learning-progress/store'
import type { RecentItem } from '@/features/learning-progress/schema'

/** Records the page in "recently visited" (used by «ادامه یادگیری»). */
export function useVisit(kind: RecentItem['kind'], id: string | undefined) {
  useEffect(() => {
    if (id) learning.visit(kind, id)
  }, [kind, id])
}
