import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Footer } from './Footer'
import { Header } from './Header'

const SearchDialog = lazy(() => import('@/features/search/SearchDialog'))

export function Layout() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchLoaded, setSearchLoaded] = useState(false)
  const location = useLocation()
  const first = useRef(true)
  const opener = useRef<HTMLElement | null>(null)

  const openSearch = () => {
    opener.current = document.activeElement as HTMLElement | null
    setSearchLoaded(true)
    setSearchOpen(true)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Marks the page as interactive: prerendered HTML is visible (and clickable) before React has attached its handlers.
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true'
  }, [])

  // After client-side navigation: scroll to top and move focus to the page heading.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    const target = document.getElementById('page-title') ?? document.getElementById('main-content')
    target?.focus({ preventScroll: true })
  }, [location.pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
        className="no-print sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-fg"
      >
        پرش به محتوای اصلی
      </a>
      <Header onSearch={openSearch} />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      {searchLoaded && (
        <Suspense fallback={null}>
          <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} returnFocusTo={opener} />
        </Suspense>
      )}
    </div>
  )
}
