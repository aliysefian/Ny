import { Link, useParams } from 'react-router'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { Section } from '@/components/educational/Section'
import { Markdown } from '@/components/shared/Markdown'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { Progress } from '@/components/ui/progress'
import { getCourse, lessonsOfModule, moduleTitle } from '@/content'
import { CurriculumSidebar, ModuleSelect } from '@/features/courses/CurriculumNav'
import { courseProgress } from '@/features/courses/progress'
import { RelatedContent, relatedForCourse } from '@/features/courses/RelatedContent'
import { useLearning } from '@/features/learning-progress/store'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { JsonLd } from '@/components/shared/JsonLd'
import { courseLd } from '@/lib/jsonld'

export default function CoursePage() {
  const { grade, course: courseId } = useParams()
  const course = courseId ? getCourse(courseId) : undefined
  const { progress } = useLearning()
  usePageMeta(course?.title, course?.summary)
  if (!course || String(course.grade) !== grade) return <NotFoundPage what="درس" />
  const p = courseProgress(course.id, progress)
  const related = relatedForCourse(course.id)

  return (
    <>
      <JsonLd data={courseLd(course, routes.course(course.grade, course.id))} />
      <PageHeader
        title={course.title}
        eyebrow={gradeLabel(course.grade)}
        description={course.summary}
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'درس‌ها', to: routes.courses() }, { label: gradeLabel(course.grade), to: routes.grade(course.grade) }, { label: course.title }]}
      />
      <div className="container-page grid gap-10 py-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <CurriculumSidebar course={course} />
        <div className="min-w-0 space-y-12">
          <ModuleSelect course={course} />
          <div>
            {course.body && <Markdown>{course.body}</Markdown>}
            {!course.curriculumVerified && (
              <p className="mt-4 max-w-2xl rounded-md border-s-4 border-accent bg-accent-soft p-3 text-sm leading-7">
                نام و ترتیب پودمان‌ها هنوز با کتاب درسی تطبیق داده نشده است.
              </p>
            )}
            {p.total > 0 && (
              <div className="mt-6 max-w-sm">
                <p className="mb-1 text-sm text-muted">
                  پیشرفت تو: {toPersianDigits(p.done)} از {toPersianDigits(p.total)} درس‌نامه
                </p>
                <Progress value={p.percent} label="پیشرفت درس" />
              </div>
            )}
          </div>

          <Section title="پودمان‌ها" id="modules">
            <ol className="space-y-8">
              {course.modules.map((m) => {
                const lessons = lessonsOfModule(course.id, m.number)
                return (
                  <li key={m.number} className="border-t border-line pt-4">
                    <h3 className="text-lg font-extrabold">
                      <Link to={routes.module(course.grade, course.id, m.number)} className="text-ink no-underline hover:text-primary-dark hover:underline">
                        {moduleTitle(course, m.number)}
                      </Link>
                    </h3>
                    {m.summary && <p className="mt-1 text-muted">{m.summary}</p>}
                    {lessons.length ? (
                      <ul className="mt-2 divide-y divide-line">
                        {lessons.map((l) => (
                          <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                            <div className="min-w-0">
                              <Link to={routes.module(course.grade, course.id, m.number, l.id)} className="font-medium">{l.title}</Link>
                              <MetaLine items={[<DifficultyMark key="d" level={l.difficulty} />, l.estimatedMinutes && <Duration key="t" minutes={l.estimatedMinutes} />]} />
                            </div>
                            <CompletedMark done={progress.completedLessons.includes(l.id)} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-muted">درس‌نامه‌های این پودمان به‌زودی اضافه می‌شوند.</p>
                    )}
                  </li>
                )
              })}
            </ol>
          </Section>

          {(Object.values(related).some((l) => l.length > 0)) && (
            <Section title="تمرین، ویدیو و خودسنجی این درس" id="related">
              <RelatedContent related={related} />
            </Section>
          )}
        </div>
      </div>
    </>
  )
}
