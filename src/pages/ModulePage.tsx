import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { Section } from '@/components/educational/Section'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/shared/Markdown'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getCourse, getLesson, lessonsOfModule, moduleTitle, orderedLessons } from '@/content'
import { CurriculumSidebar, ModuleSelect } from '@/features/courses/CurriculumNav'
import { hasRelated, RelatedContent, relatedForCourse, relatedForLesson } from '@/features/courses/RelatedContent'
import { learning, useLearning } from '@/features/learning-progress/store'
import { gradeLabel } from '@/lib/labels'
import { routes } from '@/lib/routes'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'

export default function ModulePage() {
  const { grade, course: courseId, module: moduleParam, lesson: lessonId } = useParams()
  const course = courseId ? getCourse(courseId) : undefined
  const moduleNumber = Number(moduleParam)
  const moduleInfo = course?.modules.find((m) => m.number === moduleNumber)
  const lesson = lessonId ? getLesson(lessonId) : undefined
  const { progress } = useLearning()
  useVisit('lesson', lesson?.id)
  usePageMeta(lesson?.title ?? (course && moduleInfo ? `${course.title} — ${moduleTitle(course, moduleNumber)}` : undefined))

  if (!course || !moduleInfo || String(course.grade) !== grade) return <NotFoundPage what="پودمان" />
  if (lessonId && (!lesson || lesson.course !== course.id || lesson.module !== moduleNumber)) return <NotFoundPage what="درس‌نامه" />

  const lessons = lessonsOfModule(course.id, moduleNumber)
  const all = orderedLessons(course.id)
  const index = lesson ? all.findIndex((l) => l.id === lesson.id) : -1
  const prev = index > 0 ? all[index - 1] : undefined
  const next = index >= 0 ? all[index + 1] : undefined
  const done = lesson ? progress.completedLessons.includes(lesson.id) : false
  const related = lesson ? relatedForLesson(lesson) : relatedForCourse(course.id, moduleNumber)

  const crumbs = [
    { label: 'خانه', to: routes.home() },
    { label: 'درس‌ها', to: routes.courses() },
    { label: gradeLabel(course.grade), to: routes.grade(course.grade) },
    { label: course.title, to: routes.course(course.grade, course.id) },
    lesson ? { label: moduleTitle(course, moduleNumber), to: routes.module(course.grade, course.id, moduleNumber) } : { label: moduleTitle(course, moduleNumber) },
    ...(lesson ? [{ label: lesson.title }] : []),
  ]

  return (
    <>
      <PageHeader title={lesson?.title ?? moduleTitle(course, moduleNumber)} eyebrow={lesson ? moduleTitle(course, moduleNumber) : course.title} description={lesson ? undefined : moduleInfo.summary} crumbs={crumbs}>
        {lesson && (
          <div className="mt-3">
            <MetaLine items={[<DifficultyMark key="d" level={lesson.difficulty} />, lesson.estimatedMinutes && <Duration key="t" minutes={lesson.estimatedMinutes} />]} />
          </div>
        )}
      </PageHeader>
      <div className="container-page grid gap-10 py-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <CurriculumSidebar course={course} module={moduleNumber} lesson={lesson?.id} />
        <div className="min-w-0 space-y-12">
          <ModuleSelect course={course} module={moduleNumber} />
          {lesson ? (
            <article>
              {lesson.objectives.length > 0 && (
                <aside aria-labelledby="objectives" className="mb-8 max-w-2xl rounded-md border border-line bg-surface p-5">
                  <h2 id="objectives" className="mb-2 font-extrabold">در این درس یاد می‌گیری</h2>
                  <ul className="space-y-1.5">
                    {lesson.objectives.map((o) => (
                      <li key={o} className="flex items-start gap-2">
                        <Check aria-hidden className="mt-1.5 size-4 shrink-0 text-primary" />
                        {o}
                      </li>
                    ))}
                  </ul>
                </aside>
              )}
              <Markdown>{lesson.body}</Markdown>
              <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
                <Button variant={done ? 'secondary' : 'primary'} aria-pressed={done} onClick={() => learning.toggleLesson(lesson.id)}>
                  <Check aria-hidden />
                  {done ? 'انجام شد (برای برگرداندن بزن)' : 'این درس را خواندم'}
                </Button>
                <span role="status" className="text-sm text-muted">{done ? 'در «یادگیری من» ثبت شد.' : ''}</span>
              </div>
              <nav aria-label="درس قبلی و بعدی" className="mt-8 grid gap-3 sm:grid-cols-2">
                {prev ? (
                  <Link to={routes.module(prev.grade, prev.course, prev.module, prev.id)} className="flex min-h-14 items-center gap-2 rounded-md border border-line bg-surface p-3 no-underline">
                    <ArrowRight aria-hidden className="size-5 shrink-0" />
                    <span><span className="block text-xs text-muted">درس قبلی</span>{prev.title}</span>
                  </Link>
                ) : <span />}
                {next && (
                  <Link to={routes.module(next.grade, next.course, next.module, next.id)} className="flex min-h-14 items-center justify-end gap-2 rounded-md border border-line bg-surface p-3 text-end no-underline">
                    <span><span className="block text-xs text-muted">درس بعدی</span>{next.title}</span>
                    <ArrowLeft aria-hidden className="size-5 shrink-0" />
                  </Link>
                )}
              </nav>
            </article>
          ) : (
            <Section title="درس‌نامه‌های این پودمان" id="lessons">
              {lessons.length ? (
                <ul className="divide-y divide-line border-y border-line">
                  {lessons.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link to={routes.module(course.grade, course.id, moduleNumber, l.id)} className="text-[1.0625rem] font-bold">{l.title}</Link>
                        <MetaLine items={[<DifficultyMark key="d" level={l.difficulty} />, l.estimatedMinutes && <Duration key="t" minutes={l.estimatedMinutes} />]} />
                      </div>
                      <CompletedMark done={progress.completedLessons.includes(l.id)} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-md border border-dashed border-line-strong bg-surface p-6 text-center text-muted">درس‌نامه‌های این پودمان هنوز اضافه نشده است.</p>
              )}
            </Section>
          )}
          {hasRelated(related) && (
            <Section title={lesson ? 'بعد از خواندن این درس' : 'تمرین، ویدیو و خودسنجی'} id="related">
              <RelatedContent related={related} />
            </Section>
          )}
        </div>
      </div>
    </>
  )
}
