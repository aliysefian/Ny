import type { ReactNode } from 'react'
import { Breadcrumbs, type Crumb } from './Breadcrumbs'

interface Props {
  title: string
  eyebrow?: string
  description?: ReactNode
  crumbs?: Crumb[]
  actions?: ReactNode
  children?: ReactNode
}

/** The h1 is focusable so the router can move focus here after navigation. */
export function PageHeader({ title, eyebrow, description, crumbs, actions, children }: Props) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="container-page py-8 md:py-12">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <p className="mb-1 text-sm font-bold text-primary">{eyebrow}</p>}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 id="page-title" tabIndex={-1} className="text-[1.75rem] leading-snug font-extrabold focus:outline-none md:text-[2.25rem]">
              {title}
            </h1>
            {description && <p className="mt-2 max-w-2xl text-muted md:text-lg">{description}</p>}
          </div>
          {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
        </div>
        {children}
      </div>
    </header>
  )
}
