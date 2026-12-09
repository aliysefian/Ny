import { Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Highlight } from '@/components/shared/Highlight'
import { routes } from '@/lib/routes'
import { groupHits, search } from './index-builder'
import { kindIcons } from './kind-icons'

export default function SearchDialog({ open, onOpenChange, returnFocusTo }: { open: boolean; onOpenChange: (o: boolean) => void; returnFocusTo?: React.RefObject<HTMLElement | null> }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const listId = useId()
  const listRef = useRef<HTMLDivElement>(null)

  const hits = useMemo(() => search(query, 12), [query])
  const groups = useMemo(() => groupHits(hits), [hits])
  const flat = groups.flatMap((g) => g.items)

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const go = (url: string) => {
    onOpenChange(false)
    navigate(url)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, flat.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const hit = flat[active]
      if (hit) go(hit.url)
      else if (query.trim()) go(routes.search(query.trim()))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="inset-x-0 top-[8vh] mx-auto w-[min(40rem,94vw)] rounded-lg"
        closeLabel="بستن جست‌وجو"
        onCloseAutoFocus={(e) => {
          // The dialog has no <Trigger>, so hand focus back to whatever opened it.
          if (returnFocusTo?.current?.isConnected) {
            e.preventDefault()
            returnFocusTo.current.focus()
          }
        }}
      >
        <DialogTitle className="sr-only">جست‌وجو</DialogTitle>
        <DialogDescription className="sr-only">
          عبارت مورد نظر را بنویس. با کلیدهای جهت‌دار بین نتیجه‌ها حرکت کن و با Enter باز کن.
        </DialogDescription>
        <div className="flex items-center gap-3 border-b border-line px-4 pe-14">
          <Search aria-hidden className="size-5 shrink-0 text-muted" />
          <input
            autoFocus
            type="search"
            role="combobox"
            aria-expanded={flat.length > 0}
            aria-controls={listId}
            aria-activedescendant={flat[active] ? `${listId}-${active}` : undefined}
            aria-label="جست‌وجو در درس‌ها، ویدیوها، سؤال‌ها و ابزارها"
            placeholder="مثلاً: مبنای دودویی، subnet، HTML…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
        <div ref={listRef} id={listId} role="listbox" aria-label="نتیجه‌ها" className="max-h-[60vh] overflow-y-auto p-2">
          {!query.trim() && <p className="px-3 py-6 text-center text-muted">چیزی را که می‌خواهی پیدا کنی بنویس. فارسی و انگلیسی هر دو جواب می‌دهند.</p>}
          {query.trim() && flat.length === 0 && (
            <p className="px-3 py-6 text-center text-muted">
              چیزی پیدا نشد. املای کلمه را بررسی کن یا عبارت کوتاه‌تری بنویس.
            </p>
          )}
          {groups.map((g) => (
            <div key={g.kind} role="group" aria-label={g.label} className="mb-1">
              <p className="px-3 pt-2 pb-1 text-xs font-bold text-muted">{g.label}</p>
              {g.items.map((hit) => {
                const index = flat.indexOf(hit)
                const Icon = kindIcons[hit.kind]
                return (
                  <div
                    key={hit.id}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => go(hit.url)}
                    className="flex min-h-12 cursor-pointer items-start gap-3 rounded-md px-3 py-2 aria-selected:bg-primary-soft aria-selected:outline aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-primary"
                  >
                    <Icon aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        <Highlight text={hit.title} query={query} />
                      </span>
                      {hit.summary && <span className="block truncate text-sm text-muted">{hit.summary}</span>}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        {query.trim() && (
          <div className="border-t border-line px-4 py-2 text-sm">
            <button onClick={() => go(routes.search(query.trim()))} className="min-h-9 text-primary underline underline-offset-4">
              مشاهدهٔ همهٔ نتیجه‌ها
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
