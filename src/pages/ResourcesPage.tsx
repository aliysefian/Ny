import { Download, ExternalLink, FileText, Library } from 'lucide-react'
import { FilterBar, FilterSelect } from '@/components/educational/FilterSelect'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/EmptyState'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { SaveButton } from '@/components/shared/SaveButton'
import { content, getCourse, GRADES } from '@/content'
import { gradeLabel, resourceTypeLabels } from '@/lib/labels'
import { formatBytes } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { asset } from '@/lib/utils'
import { useFilters } from '@/hooks/useFilters'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function ResourcesPage() {
  usePageMeta('منابع آموزشی', 'جزوه‌ها، برگه‌های تمرین، کتاب‌های درسی و پیوندهای آموزشی')
  const { values, set, clear, active } = useFilters(['type', 'grade'] as const)
  const list = content.resources.filter((r) => (!values.type || r.type === values.type) && (!values.grade || String(r.grade) === values.grade))
  const hasFiles = content.resources.some((r) => r.file)

  return (
    <>
      <PageHeader title="منابع آموزشی" description="کتاب‌های درسی، جزوه‌ها و پیوندهای آموزشی مفید. فقط منبع‌هایی که بازنشر آن‌ها مجاز است اینجا قرار می‌گیرد." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'منابع آموزشی' }]} />
      <div className="container-page py-10">
        {content.resources.length === 0 ? (
          <EmptyState icon={Library} title="هنوز منبعی اضافه نشده است">جزوه‌ها و فایل‌های آموزشی به‌زودی اینجا قرار می‌گیرند.</EmptyState>
        ) : (
          <>
            <FilterBar active={active} onReset={clear}>
              <FilterSelect label="نوع منبع" value={values.type} onChange={(v) => set('type', v)} options={Object.entries(resourceTypeLabels).map(([value, label]) => ({ value, label }))} />
              <FilterSelect label="پایه" value={values.grade} onChange={(v) => set('grade', v)} options={GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) }))} />
            </FilterBar>
            {list.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {list.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start gap-4 py-5">
                    <FileText aria-hidden className="mt-1 size-6 shrink-0 text-primary" strokeWidth={1.5} />
                    <div className="min-w-0 flex-1 basis-64">
                      <h2 className="text-[1.0625rem] font-bold">{r.title}</h2>
                      <p className="mt-0.5 leading-7 text-muted">{r.description}</p>
                      <div className="mt-1">
                        <MetaLine items={[resourceTypeLabels[r.type], r.grade && gradeLabel(r.grade), r.course && getCourse(r.course)?.title, r.module && `پودمان ${r.module}`, r.sizeBytes && formatBytes(r.sizeBytes), r.source]} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SaveButton kind="savedResources" id={r.id} label={r.title} />
                      {r.file ? (
                        <Button asChild size="sm">
                          <a href={asset(r.file)} download>
                            <Download aria-hidden /> دانلود
                          </a>
                        </Button>
                      ) : (
                        <Button asChild size="sm">
                          <a href={r.url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink aria-hidden /> باز کردن
                            <span className="sr-only"> (پیوند بیرونی، در زبانهٔ جدید)</span>
                          </a>
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Library} title="منبعی با این فیلترها پیدا نشد">فیلترها را کم کن یا پاک کن.</EmptyState>
            )}
            {!hasFiles && <p className="mt-6 text-sm text-muted">فایل‌های قابل‌دانلود (جزوه و برگهٔ تمرین) هنوز اضافه نشده‌اند؛ فعلاً فقط پیوندهای آموزشی بیرونی موجود است.</p>}
          </>
        )}
      </div>
    </>
  )
}
