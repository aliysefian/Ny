import { Menu, Search } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { MoreMenu } from './MoreMenu'
import { Wordmark } from '@/components/shared/Brand'
import { ThemeToggle } from '@/features/theme/ThemeToggle'
import { cn } from '@/lib/utils'
import { primaryNav, secondaryNav } from './nav-items'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'relative flex min-h-11 items-center px-3 text-[0.95rem] text-ink no-underline hover:text-primary-dark',
    isActive && 'font-bold text-primary-dark after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-accent',
  )

export function Header({ onSearch }: { onSearch: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <header className="site-header no-print sticky top-0 z-40 border-b border-line">
      <div className="container-page flex h-16 items-center gap-2">
        <Wordmark />
        <nav aria-label="منوی اصلی" className="ms-6 hidden items-center lg:flex">
          {primaryNav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
          <MoreMenu />
        </nav>

        <div className="ms-auto flex items-center gap-1">
          <Button variant="secondary" size="md" onClick={onSearch} aria-label="جست‌وجو در سایت" aria-keyshortcuts="Control+K" className="gap-2">
            <Search aria-hidden />
            <span className="hidden sm:inline">جست‌وجو</span>
          </Button>
          <ThemeToggle />
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="باز کردن منو">
                <Menu aria-hidden className="size-6" />
              </Button>
            </DialogTrigger>
            <DialogContent className="inset-y-0 start-0 w-[min(20rem,88vw)] overflow-y-auto p-5">
              <DialogTitle className="mb-1 text-lg font-extrabold">منو</DialogTitle>
              <DialogDescription className="sr-only">پیوندهای اصلی سایت</DialogDescription>
              <nav aria-label="منوی موبایل" className="mt-3 flex flex-col">
                {[...primaryNav, ...secondaryNav].map((item, i) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-12 items-center border-b border-line text-base text-ink no-underline',
                        i === primaryNav.length && 'mt-4 border-t-2 border-t-line',
                        isActive && 'font-bold text-primary-dark',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-md border border-line bg-bg p-2 ps-3">
                <span className="text-sm font-bold">حالت نمایش</span>
                <ThemeToggle withLabel />
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  )
}
