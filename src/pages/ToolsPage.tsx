import { Link } from 'react-router'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getLesson, pick } from '@/content'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { toolsMeta } from '@/features/educational-tools/meta'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function ToolsPage() {
  usePageMeta('ابزارهای آموزشی', 'آزمایشگاه تعاملی لینوکس، مبدل مبنا، ماشین‌حساب زیرشبکه، گیت‌های منطقی، مبدل واحدهای ذخیره‌سازی و زمین‌بازی HTML')
  return (
    <>
      <PageHeader title="ابزارهای آموزشی" description="ابزارهایی که به فهمیدن درس‌ها کمک می‌کنند. همه روی همین دستگاه کار می‌کنند و چیزی جایی ارسال نمی‌شود." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'ابزارها' }]} />
      <div className="container-page py-10">
        <ItemList>
          {toolsMeta.map((t) => {
            const lessons = pick(t.lessons, getLesson).length
            return (
              <ItemRow
                key={t.id}
                to={routes.tool(t.id)}
                title={t.title}
                summary={t.description}
                leading={<t.icon aria-hidden className="size-7" strokeWidth={1.5} />}
                meta={<MetaLine items={[t.grade && gradeLabel(t.grade), lessons > 0 ? `${toPersianDigits(lessons)} درس‌نامهٔ مرتبط` : 'ابزار عمومی']} />}
              />
            )
          })}
        </ItemList>
        <p className="mt-6 text-sm text-muted">ابزار دلخواهت اینجا نیست؟ به معلمت پیشنهاد بده. <Link to={routes.about()} className="underline">دربارهٔ سایت</Link></p>
      </div>
    </>
  )
}
