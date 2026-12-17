import { Link, useParams } from 'react-router'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { Progress } from '@/components/ui/progress'
import { content, coursesOfGrade, getGrade, GRADES, lessonsOfCourse } from '@/content'
import { courseProgress, gradeProgress } from '@/features/courses/progress'
import { useLearning } from '@/features/learning-progress/store'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'

const gradeBar: Record<number, string> = { 10: 'bg-grade-10', 11: 'bg-grade-11', 12: 'bg-grade-12' }

export default function CoursesPage() {
  const { grade: gradeParam } = useParams()
  const grade = gradeParam ? Number(gradeParam) : undefined
  const valid = grade === undefined || (GRADES as readonly number[]).includes(grade)
  const { progress } = useLearning()
  usePageMeta(grade ? `درس‌های ${gradeLabel(grade)}` : 'درس‌ها', grade ? getGrade(grade)?.description : 'درس‌های رشتهٔ کامپیوتر هنرستان برای پایه‌های دهم، یازدهم و دوازدهم')
  if (!valid) return <NotFoundPage what="پایه" />

  const grades = grade ? [grade] : [...GRADES]
  const sample = content.courses.some((c) => !c.curriculumVerified)

  return (
    <>
      <PageHeader
        title={grade ? `درس‌های ${gradeLabel(grade)}` : 'درس‌ها'}
        description={grade ? getGrade(grade)?.description : 'درس‌های هر پایه را ببین و از هر جا که می‌خواهی شروع کن.'}
        crumbs={[{ label: 'خانه', to: routes.home() }, ...(grade ? [{ label: 'درس‌ها', to: routes.courses() }, { label: gradeLabel(grade) }] : [{ label: 'درس‌ها' }])]}
      />
      <div className="container-page py-10">
        {sample && (
          <p className="mb-8 max-w-3xl rounded-md border-s-4 border-accent bg-accent-soft p-4 text-[0.95rem] leading-7">
            نام درس‌ها و پودمان‌های این بخش هنوز با فهرست رسمی کتاب‌های درسی سال جاری تطبیق داده نشده است. اگر تفاوتی دیدی، به معلمت بگو تا اصلاح شود.
          </p>
        )}
        <div className="space-y-12">
          {grades.map((g) => {
            const gp = gradeProgress(g, progress)
            return (
            <section key={g} aria-labelledby={`grade-${g}`}>
              {!grade && (
                <h2 id={`grade-${g}`} className="section-label mb-2 text-xl">
                  <span className={cn('inline-block h-5 w-1.5 rounded-full', gradeBar[g])} aria-hidden />
                  <Link to={routes.grade(g)} className="no-underline">{gradeLabel(g)}</Link>
                </h2>
              )}
              {gp.total > 0 && gp.done > 0 && (
                <p className="mb-3 flex items-center gap-3 text-sm text-muted">
                  <Progress value={gp.percent} label={`پیشرفت ${gradeLabel(g)}`} className="max-w-xs" />
                  <span>{toPersianDigits(gp.done)} از {toPersianDigits(gp.total)} درس‌نامهٔ {gradeLabel(g)} خوانده شده</span>
                </p>
              )}
              <ItemList label={gradeLabel(g)}>
                {coursesOfGrade(g).map((c) => {
                  const p = courseProgress(c.id, progress)
                  return (
                    <ItemRow
                      key={c.id}
                      to={routes.course(g, c.id)}
                      title={c.title}
                      summary={c.summary}
                      meta={<MetaLine items={[`${toPersianDigits(c.modules.length)} پودمان`, `${toPersianDigits(lessonsOfCourse(c.id).length)} درس‌نامه`]} />}
                      trailing={
                        p.total > 0 ? (
                          <div className="w-28 text-end text-sm text-muted">
                            <Progress value={p.percent} label={`پیشرفت ${c.title}`} />
                            <span className="mt-1 block">{toPersianDigits(p.done)} از {toPersianDigits(p.total)}</span>
                          </div>
                        ) : undefined
                      }
                    />
                  )
                })}
              </ItemList>
            </section>
            )
          })}
        </div>
      </div>
    </>
  )
}
