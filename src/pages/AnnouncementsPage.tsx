import { Megaphone, Pin } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { Markdown } from '@/components/shared/Markdown'
import { PageHeader } from '@/components/shared/PageHeader'
import { content } from '@/content'
import { gradeLabel } from '@/lib/labels'
import { formatPersianDate } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function AnnouncementsPage() {
  usePageMeta('اطلاعیه‌های آموزشی', 'آخرین اطلاعیه‌ها و خبرهای آموزشی کلاس کامپیوتر')
  const list = [...content.announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.date > a.date ? 1 : -1))
  return (
    <>
      <PageHeader title="اطلاعیه‌های آموزشی" description="خبرهای کلاس، زمان امتحان‌ها و تغییرات سایت." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'اطلاعیه‌ها' }]} />
      <div className="container-page py-10">
        {list.length === 0 ? (
          <EmptyState icon={Megaphone} title="اطلاعیهٔ جدیدی وجود ندارد">وقتی خبری باشد اینجا می‌نویسیم.</EmptyState>
        ) : (
          <ul className="max-w-3xl space-y-8">
            {list.map((a) => (
              <li key={a.id}>
                <article className="border-s-4 border-accent ps-5">
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                    <time dateTime={a.date}>{formatPersianDate(a.date)}</time>
                    {a.grade && <span>{gradeLabel(a.grade)}</span>}
                    {a.pinned && <span className="inline-flex items-center gap-1 font-medium text-accent-ink"><Pin aria-hidden className="size-4" />سنجاق‌شده</span>}
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold">{a.title}</h2>
                  <div className="mt-2"><Markdown>{a.body}</Markdown></div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
