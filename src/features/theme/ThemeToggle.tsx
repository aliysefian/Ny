import { Monitor, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { nextThemePreference, type ThemePreference } from './theme'
import { useTheme } from './useTheme'

export const themeLabels: Record<ThemePreference, string> = {
  light: 'روشن',
  dark: 'تاریک',
  system: 'مطابق سیستم',
}

const icons = { light: Sun, dark: Moon, system: Monitor } as const

/** One button that cycles light → dark → system. The label always says what the next press does. */
export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { preference, cycle } = useTheme()
  const Icon = icons[preference]
  const next = nextThemePreference(preference)
  const label = `حالت نمایش: ${themeLabels[preference]}. تغییر به ${themeLabels[next]}`
  return (
    <Button
      variant="ghost"
      size={withLabel ? 'md' : 'icon'}
      onClick={cycle}
      aria-label={label}
      title={label}
      className={cn('gap-2', className)}
      data-theme-preference={preference}
    >
      <Icon aria-hidden className="size-5" />
      {withLabel && <span>{themeLabels[preference]}</span>}
    </Button>
  )
}
