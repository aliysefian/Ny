import { ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { secondaryNav } from './nav-items'

/**
 * Disclosure-style navigation menu (WAI-ARIA APG "Disclosure Navigation"): a button toggles a plain list of links.
 * It closes on Escape, outside click, focus leaving the menu and route changes.
 */
export function MoreMenu() {
  const [open, setOpen] = useState(false)
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-1 px-3 text-[0.95rem] hover:text-primary-dark"
      >
        بیشتر <ChevronDown aria-hidden className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>
      <ul
        id={id}
        hidden={!open}
        className="absolute end-0 top-full z-50 mt-1 min-w-56 rounded-md border border-line bg-surface p-1 shadow-[var(--shadow-overlay)]"
      >
        {secondaryNav.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn('flex min-h-11 items-center rounded-sm px-3 text-[0.95rem] text-ink no-underline hover:bg-primary-soft', isActive && 'font-bold text-primary-dark')
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
