import { PlayCircle } from 'lucide-react'
import { Link } from 'react-router'
import { FilterBar, FilterSelect } from '@/components/educational/FilterSelect'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { MetaLine } from '@/components/shared/Meta'
import { content, getCourse, GRADES } from '@/content'
import { VideoPoster } from '@/features/videos/VideoPoster'
import { useLearning } from '@/features/learning-progress/store'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { asset } from '@/lib/utils'
import { useFilters } from '@/hooks/useFilters'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function VideosPage() {
  usePageMeta('ویدیوها', 'کتابخانهٔ ویدیوهای آموزشی')
  const { values, set, clear, active } = useFilters(['grade', 'course', 'module'] as const)
  const { progress } = useLearning()
  const courses = content.courses.filter((c) => !values.grade || String(c.grade) === values.grade)
  const course = getCourse(values.course)
  const videos = content.videos.filter(
    (v) => (!values.grade || String(v.grade) === values.grade) && (!values.course || v.course === values.course) && (!values.module || String(v.module) === values.module),
  )

  return (
    <>
      <PageHeader title="ویدیوها" description="فیلم‌های آموزشی را ببین. هر ویدیو فقط وقتی دکمهٔ پخش را بزنی بارگذاری می‌شود." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'ویدیوها' }]} />
      <div className="container-page py-10">
        {content.videos.length === 0 ? (
          <EmptyState icon={PlayCircle} title="هنوز ویدیویی اضافه نشده است">
            ویدیوهای آموزشی به‌زودی از آپارات اینجا قرار می‌گیرند. تا آن موقع می‌توانی درس‌نامه‌ها و تمرین‌ها را ببینی.
          </EmptyState>
        ) : (
          <>
            <FilterBar active={active} onReset={clear}>
              <FilterSelect label="پایه" value={values.grade} onChange={(v) => set('grade', v, ['course', 'module'])} options={GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) }))} />
              <FilterSelect label="درس" value={values.course} onChange={(v) => set('course', v, ['module'])} options={courses.map((c) => ({ value: c.id, label: c.title }))} />
              <FilterSelect label="پودمان" value={values.module} disabled={!course} onChange={(v) => set('module', v)} options={(course?.modules ?? []).map((m) => ({ value: String(m.number), label: `پودمان ${toPersianDigits(m.number)}` }))} />
            </FilterBar>
            {videos.length === 0 ? (
              <EmptyState icon={PlayCircle} title="ویدیویی با این فیلترها پیدا نشد">فیلترها را عوض کن یا پاکشان کن.</EmptyState>
            ) : (
              <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {videos.map((v) => (
                  <li key={v.id}>
                    <Link to={routes.video(v.id)} className="group block text-ink no-underline hover:text-ink">
                      <div className="relative aspect-video overflow-hidden rounded-md bg-primary-dark">
                        <VideoPoster title={v.title} thumbnail={v.thumbnail ? asset(v.thumbnail) : undefined} />
                        {v.duration && <span className="absolute bottom-2 start-2 rounded-xs bg-code-bg/90 px-1.5 text-xs text-white"><bdi>{toPersianDigits(v.duration)}</bdi></span>}
                      </div>
                      <h2 className="mt-2 text-[1.0625rem] font-bold group-hover:text-primary-dark group-hover:underline">{v.title}</h2>
                    </Link>
                    <div className="flex items-center justify-between gap-2">
                      <MetaLine items={[gradeLabel(v.grade), getCourse(v.course)?.title]} />
                      {progress.completedVideos.includes(v.id) && <CompletedMark done />}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  )
}
