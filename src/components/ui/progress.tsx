import { Progress as ProgressPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Progress({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <ProgressPrimitive.Root
      value={value}
      aria-label={label}
      className={cn('h-2 w-full overflow-hidden rounded-sm bg-line', className)}
    >
      <ProgressPrimitive.Indicator className="h-full bg-primary transition-[width]" style={{ width: `${value}%` }} />
    </ProgressPrimitive.Root>
  )
}
