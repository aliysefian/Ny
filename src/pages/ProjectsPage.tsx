import { FolderKanban } from 'lucide-react'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { EmptyState } from '@/components/shared/EmptyState'
import { MetaLine, DifficultyMark } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { content } from '@/content'
import { gradeLabel } from '@/lib/labels'
import { formatMinutes } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function ProjectsPage() {
  usePageMeta('پروژه‌ها', 'پروژه‌های عملی برای تمرین مهارت‌ها')
  return (
    <>
      <PageHeader title="پروژه‌ها" description="پروژه‌ها کمک می‌کنند چند مهارت را با هم به کار ببری. یکی را انتخاب کن و قدم‌به‌قدم جلو برو." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'پروژه‌ها' }]} />
      <div className="container-page py-10">
        {content.projects.length ? (
          <ItemList>
            {content.projects.map((p) => (
              <ItemRow key={p.id} to={routes.project(p.id)} title={p.title} summary={p.summary} meta={<MetaLine items={[p.grade && gradeLabel(p.grade), <DifficultyMark key="d" level={p.difficulty} />, `حدود ${formatMinutes(Math.round(p.estimatedHours * 60))}`]} />} />
            ))}
          </ItemList>
        ) : (
          <EmptyState icon={FolderKanban} title="هنوز پروژه‌ای اضافه نشده است">پروژه‌های عملی به‌زودی اینجا قرار می‌گیرند.</EmptyState>
        )}
      </div>
    </>
  )
}
