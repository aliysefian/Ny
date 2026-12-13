import { Link } from 'react-router'
import { site } from '@/content'
import { routes } from '@/lib/routes'

export function BrandMark({ className = 'size-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill="var(--color-primary)" />
      <path d="M9 11l6 5-6 5" fill="none" stroke="var(--color-primary-fg)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="17.5" y="20" width="7" height="2.6" rx="1.3" fill="var(--color-accent)" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <Link to={routes.home()} className="flex items-center gap-3 text-ink no-underline hover:text-ink" aria-label={`${site.title} — صفحهٔ اصلی`}>
      <BrandMark />
      <span className="flex flex-col leading-tight">
        <span className="text-[1.05rem] font-extrabold">آموزش کامپیوتر</span>
        <span className="text-[0.8125rem] text-muted">با {site.teacherName}</span>
      </span>
    </Link>
  )
}
