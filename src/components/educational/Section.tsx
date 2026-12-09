import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'

export function Section({
  title,
  id,
  more,
  children,
  className = '',
}: {
  title: string
  id?: string
  more?: { to: string; label: string }
  children: ReactNode
  className?: string
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id={id} className="text-xl font-extrabold md:text-2xl">
          {title}
        </h2>
        {more && (
          <Link to={more.to} className="inline-flex min-h-9 items-center gap-1 text-sm whitespace-nowrap">
            {more.label}
            <ArrowLeft aria-hidden className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
