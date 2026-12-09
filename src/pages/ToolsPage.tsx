import { Link } from 'react-router'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { PageHeader } from '@/components/shared/PageHeader'
import { toolsMeta } from '@/features/educational-tools/meta'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function ToolsPage() {
  usePageMeta('ابزارهای آموزشی', 'مبدل مبنا، ماشین‌حساب زیرشبکه، گیت‌های منطقی، مبدل واحدهای ذخیره‌سازی و زمین‌بازی HTML')
  return (
    <>
      <PageHeader title="ابزارهای آموزشی" description="ابزارهایی که به فهمیدن درس‌ها کمک می‌کنند. همه روی همین دستگاه کار می‌کنند و چیزی جایی ارسال نمی‌شود." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'ابزارها' }]} />
      <div className="container-page py-10">
        <ItemList>
          {toolsMeta.map((t) => (
            <ItemRow key={t.id} to={routes.tool(t.id)} title={t.title} summary={t.description} leading={<t.icon aria-hidden className="size-7" strokeWidth={1.5} />} />
          ))}
        </ItemList>
        <p className="mt-6 text-sm text-muted">ابزار دلخواهت اینجا نیست؟ به معلمت پیشنهاد بده. <Link to={routes.about()} className="underline">دربارهٔ سایت</Link></p>
      </div>
    </>
  )
}
