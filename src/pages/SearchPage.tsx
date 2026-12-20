import { Search as SearchIcon } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/shared/EmptyState'
import { Highlight } from '@/components/shared/Highlight'
import { PageHeader } from '@/components/shared/PageHeader'
import { groupHits, kindOrder, search, type SearchKind } from '@/features/search/index-builder'
import { kindIcons } from '@/features/search/kind-icons'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const kind = params.get('kind') as SearchKind | null
  usePageMeta(q ? `جست‌وجو: ${q}` : 'جست‌وجو', undefined, { noindex: true })

  const hits = useMemo(() => search(q, 100), [q])
  const groups = groupHits(hits)
  const shown = kind ? groups.filter((g) => g.kind === kind) : groups
  const update = (next: Record<string, string>) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      for (const [k, v] of Object.entries(next)) {
        if (v) n.set(k, v)
        else n.delete(k)
      }
      return n
    }, { replace: true })

  return (
    <>
      <PageHeader title="جست‌وجو" crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'جست‌وجو' }]}>
        <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-4 max-w-2xl">
          <label htmlFor="search-q" className="mb-1 block font-bold">چه چیزی دنبالش هستی؟</label>
          <div className="relative">
            <SearchIcon aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <input id="search-q" type="search" className="field ps-11" value={q} onChange={(e) => update({ q: e.target.value })} placeholder="مثلاً: مبنای دودویی، subnet، HTML…" autoComplete="off" />
          </div>
        </form>
      </PageHeader>
      <div className="container-page py-10">
        {!q.trim() ? (
          <EmptyState icon={SearchIcon} title="عبارتی را بنویس">در درس‌ها، ویدیوها، سؤال‌ها، تمرین‌ها، منابع، پروژه‌ها و ابزارها جست‌وجو می‌شود.</EmptyState>
        ) : hits.length === 0 ? (
          <EmptyState icon={SearchIcon} title="چیزی پیدا نشد">املای کلمه را بررسی کن، عبارت کوتاه‌تری بنویس یا به‌جای فارسی، معادل انگلیسی را امتحان کن.</EmptyState>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <nav aria-label="دسته‌بندی نتیجه‌ها">
              <p className="mb-2 text-sm font-bold text-muted">{toPersianDigits(hits.length)} نتیجه</p>
              <ul className="space-y-1">
                <li>
                  <button onClick={() => update({ kind: '' })} aria-pressed={!kind} className={cn('min-h-10 w-full rounded-md px-3 text-start', !kind ? 'bg-primary-soft font-bold' : 'hover:bg-primary-soft')}>همه</button>
                </li>
                {kindOrder.filter((k) => groups.some((g) => g.kind === k)).map((k) => {
                  const g = groups.find((x) => x.kind === k)!
                  return (
                    <li key={k}>
                      <button onClick={() => update({ kind: k })} aria-pressed={kind === k} className={cn('flex min-h-10 w-full items-center justify-between rounded-md px-3 text-start', kind === k ? 'bg-primary-soft font-bold' : 'hover:bg-primary-soft')}>
                        {g.label}<span className="text-sm text-muted">{toPersianDigits(g.items.length)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </nav>
            <div className="space-y-8" aria-live="polite">
              {shown.map((g) => (
                <section key={g.kind} aria-labelledby={`res-${g.kind}`}>
                  <h2 id={`res-${g.kind}`} className="section-label mb-1 text-base">{g.label}</h2>
                  <ul className="divide-y divide-line">
                    {g.items.map((hit) => {
                      const Icon = kindIcons[hit.kind]
                      return (
                        <li key={hit.id} className="flex gap-3 py-3">
                          <Icon aria-hidden className="mt-1.5 size-5 shrink-0 text-primary" />
                          <div className="min-w-0">
                            <Link to={hit.url} className="font-bold"><Highlight text={hit.title} query={q} /></Link>
                            {hit.summary && <p className="text-sm text-muted">{hit.summary}</p>}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
