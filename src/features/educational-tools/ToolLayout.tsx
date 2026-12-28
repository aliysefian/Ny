import { BookOpen, Info, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { getLesson, pick } from '@/content'
import { routes } from '@/lib/routes'
import type { ToolMeta } from './meta'

/** Shared frame for every educational tool: how it works, the tool itself, related lessons and the privacy note. */
export function ToolLayout({ meta, children }: { meta: ToolMeta; children: ReactNode }) {
  const lessons = pick(meta.lessons, getLesson)
  const howTo = (
    <section aria-labelledby="how-to" className="flex gap-3 rounded-md border border-line bg-surface p-4 leading-8 lg:max-w-4xl">
      <Info aria-hidden className="mt-1.5 size-5 shrink-0 text-primary" />
      <div>
        <h2 id="how-to" className="font-extrabold">چطور کار می‌کند؟</h2>
        <p className="text-[0.95rem] text-muted">{meta.howTo}</p>
      </div>
    </section>
  )
  const app = meta.layout === 'app'
  return (
    <div className="space-y-10">
      {!app && howTo}
      {children}
      {app && howTo}

      <div className="grid gap-8 border-t border-line pt-8 md:grid-cols-2">
        {lessons.length > 0 && (
          <section aria-labelledby="tool-lessons">
            <h2 id="tool-lessons" className="mb-2 flex items-center gap-2 text-lg font-extrabold">
              <BookOpen aria-hidden className="size-5 text-primary" />
              درس‌نامه‌های مرتبط
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              {lessons.map((l) => (
                <li key={l.id} className="py-2.5">
                  <Link to={routes.module(l.grade, l.course, l.module, l.id)} className="font-medium">{l.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="flex items-start gap-2 text-sm leading-7 text-muted">
          <ShieldCheck aria-hidden className="mt-1 size-5 shrink-0 text-success" />
          همه‌چیز روی همین دستگاه حساب می‌شود؛ هیچ داده‌ای به اینترنت فرستاده نمی‌شود.
        </p>
      </div>
    </div>
  )
}
