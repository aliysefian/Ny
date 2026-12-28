import { CircleCheck, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Objective } from '../curriculum/types'
import { Mixed } from './RichText'

/** Live check list, computed from the state of the virtual computer. */
export function Objectives({ objectives, met }: { objectives: Objective[]; met: boolean[] }) {
  return (
    <ul className="space-y-1" data-testid="objectives">
      {objectives.map((o, i) => {
        const Icon = met[i] ? CircleCheck : Circle
        return (
          <li key={i} data-met={met[i]} className={cn('flex items-start gap-2 text-sm leading-7', met[i] ? 'text-success' : 'text-ink')}>
            <Icon aria-hidden className="mt-1.5 size-4 shrink-0" />
            <span><Mixed>{o.textFa}</Mixed><span className="sr-only">{met[i] ? ' (انجام شد)' : ' (هنوز انجام نشده)'}</span></span>
          </li>
        )
      })}
    </ul>
  )
}
