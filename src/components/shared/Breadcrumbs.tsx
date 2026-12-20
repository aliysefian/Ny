import { ChevronLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { breadcrumbLd } from '@/lib/jsonld'
import { JsonLd } from './JsonLd'

export interface Crumb {
  label: string
  to?: string
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="مسیر صفحه" className="no-print mb-3 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {item.to ? (
              <Link to={item.to} className="text-muted underline-offset-4 hover:text-primary-dark hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {item.label}
              </span>
            )}
            {i < items.length - 1 && <ChevronLeft aria-hidden className="size-4 text-line-strong" />}
          </li>
        ))}
      </ol>
      <JsonLd data={breadcrumbLd(items, pathname)} />
    </nav>
  )
}
