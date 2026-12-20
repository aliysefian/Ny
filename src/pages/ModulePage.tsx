import { ArrowLeft, ArrowRight, BookOpen, Check, ClipboardCheck, ListChecks, ListTree, PartyPopper } from 'lucide-react'
import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { EducationalCallout } from '@/components/educational/EducationalCallout'
import { Section } from '@/components/educational/Section'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Markdown } from '@/components/shared/Markdown'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { SaveButton } from '@/components/shared/SaveButton'
import { getCourse, getLesson, getVideo, lessonsOfModule, moduleTitle, orderedLessons, pick } from '@/content'
import { CurriculumSidebar, MobileCurriculumBar } from '@/features/courses/CurriculumNav'
import { moduleProgress } from '@/features/courses/progress'
import { hasRelated, RelatedContent, relatedForCourse, relatedForLesson } from '@/features/courses/RelatedContent'
import { extractHeadings, type TocHeading } from '@/features/courses/toc'
import { LessonBody } from '@/features/courses/LessonBody'
import { learning, useLearning } from '@/features/learning-progress/store'
import { AparatPlayer } from '@/features/videos/AparatPlayer'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { JsonLd } from '@/components/shared/JsonLd'
import { learningResourceLd } from '@/lib/jsonld'
import { clip } from '@/lib/seo'
import { plainText } from '@/lib/text'

const TOC_MIN_HEADINGS = 3

/** In-page links: scroll and move focus ourselves (the router would otherwise treat the click as a navigation). */
function TocList({ headings, onNavigate }: { headings: TocHeading[]; onNavigate?: () => void }) {
  const go = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      e.preventDefault()
      const el = document.getElementById(id)
      if (!el) return
      el.scrollIntoView({ block: 'start' })
      el.focus({ preventScroll: true })
      onNavigate?.()
    },
    [onNavigate],
  )
  return (
    <ol className="space-y-1 text-sm">
      {headings.map((h) => (
        <li key={h.id} className={cn(h.level === 3 && 'ps-4')}>
          <a href={`#${h.id}`} onClick={(e) => go(e, h.id)} className="block py-1 leading-6 text-muted no-underline hover:text-primary-dark hover:underline">
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  )
}

export default function ModulePage() {
  const { grade, course: courseId, module: moduleParam, lesson: lessonId } = useParams()
  const course = courseId ? getCourse(courseId) : undefined
  const moduleNumber = Number(moduleParam)
  const moduleInfo = course?.modules.find((m) => m.number === moduleNumber)
  const lesson = lessonId ? getLesson(lessonId) : undefined
  const { progress } = useLearning()
  useVisit('lesson', lesson?.id)
  const metaDescription = lesson
    ? clip(plainText(lesson.summary || lesson.body) || lesson.objectives.join('، '))
    : moduleInfo?.summary || course?.summary
  usePageMeta(lesson?.title ?? (course && moduleInfo ? `${course.title} — ${moduleTitle(course, moduleNumber)}` : undefined), metaDescription || undefined, {
    ogType: lesson ? 'article' : 'website',
  })

  if (!course || !moduleInfo || String(course.grade) !== grade) return <NotFoundPage what="پودمان" />
  if (lessonId && (!lesson || lesson.course !== course.id || lesson.module !== moduleNumber)) return <NotFoundPage what="درس‌نامه" />

  const lessons = lessonsOfModule(course.id, moduleNumber)
  const all = orderedLessons(course.id)
  const index = lesson ? all.findIndex((l) => l.id === lesson.id) : -1
  const prev = index > 0 ? all[index - 1] : undefined
  const next = index >= 0 ? all[index + 1] : undefined
  const done = lesson ? progress.completedLessons.includes(lesson.id) : false
  const related = lesson ? relatedForLesson(lesson) : relatedForCourse(course.id, moduleNumber)
  const videos = lesson ? pick(lesson.videos, getVideo) : []
  const headings = lesson ? extractHeadings(lesson.body) : []
  const showToc = headings.length >= TOC_MIN_HEADINGS
  const mp = moduleProgress(course.id, moduleNumber, progress)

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
      {lesson && (
        <JsonLd
          data={learningResourceLd({
            path: routes.module(course.grade, course.id, moduleNumber, lesson.id),
            name: lesson.title,
            description: metaDescription ?? lesson.title,
            kind: 'درس‌نامه',
            grade: lesson.grade,
            objectives: lesson.objectives,
            minutes: lesson.estimatedMinutes,
            updated: lesson.updated,
            course: { title: course.title, path: routes.course(course.grade, course.id) },
          })}
        />
      )}
      <PageHeader
        title={lesson?.title ?? moduleTitle(course, moduleNumber)}
        eyebrow={lesson ? moduleTitle(course, moduleNumber) : course.title}
        description={lesson ? undefined : moduleInfo.summary}
        crumbs={crumbs}
        actions={lesson ? <SaveButton kind="savedLessons" id={lesson.id} label={lesson.title} /> : undefined}
      >
        {lesson ? (
          <div className="mt-3">
            <MetaLine items={[<DifficultyMark key="d" level={lesson.difficulty} />, lesson.estimatedMinutes && <Duration key="t" minutes={lesson.estimatedMinutes} />, done && <CompletedMark key="c" done />]} />
          </div>
        ) : (
          mp.total > 0 && (
            <div className="mt-4 max-w-sm">
              <p className="mb-1 text-sm text-muted">
                پیشرفت این پودمان: {toPersianDigits(mp.done)} از {toPersianDigits(mp.total)} درس‌نامه
              </p>
              <Progress value={mp.percent} label="پیشرفت پودمان" />
            </div>
          )
        )}
      </PageHeader>

      <div className={cn('container-page grid gap-10 py-10 lg:grid-cols-[17rem_minmax(0,1fr)]', showToc && 'xl:grid-cols-[17rem_minmax(0,1fr)_13rem]')}>
        <CurriculumSidebar course={course} module={moduleNumber} lesson={lesson?.id} />

        <div className="min-w-0 space-y-12">
          <MobileCurriculumBar course={course} module={moduleNumber} lesson={lesson?.id} />
          {lesson ? (
            <article className="prose-width space-y-8">
              {showToc && (
                <details className="rounded-md border border-line bg-surface px-4 py-2 xl:hidden">
                  <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
                    <ListTree aria-hidden className="size-5 text-primary" />
                    در این صفحه
                  </summary>
                  <nav aria-label="فهرست این صفحه" className="border-t border-line pt-2 pb-1">
                    <TocList headings={headings} />
                  </nav>
                </details>
              )}

              {lesson.objectives.length > 0 && (
                <aside aria-labelledby="objectives" className="rounded-md border border-line bg-surface p-5">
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

              {lesson.prerequisites.length > 0 && (
                <aside aria-labelledby="prereq" className="rounded-md border border-dashed border-line-strong p-5">
                  <h2 id="prereq" className="mb-2 flex items-center gap-2 font-extrabold">
                    <BookOpen aria-hidden className="size-5 text-primary" />
                    پیش‌نیازها
                  </h2>
                  <p className="mb-2 text-sm text-muted">بهتر است قبل از این درس، این‌ها را بلد باشی:</p>
                  <ul className="list-disc space-y-1 ps-5 marker:text-primary">
                    {lesson.prerequisites.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </aside>
              )}

              {videos.length > 0 && (
                <section aria-labelledby="lesson-videos" className="space-y-6">
                  <h2 id="lesson-videos" className="text-xl font-extrabold">ویدیوی این درس</h2>
                  {videos.map((v) => (
                    <div key={v.id}>
                      <AparatPlayer aparat={v.aparat} title={v.title} thumbnail={v.thumbnail} />
                      <p className="mt-2 text-sm">
                        <Link to={routes.video(v.id)}>{v.title}</Link>
                        {v.duration && <span className="text-muted"> · مدت: {toPersianDigits(v.duration)}</span>}
                      </p>
                    </div>
                  ))}
                </section>
              )}

              <LessonBody>{lesson.body}</LessonBody>

              {lesson.summary && (
                <EducationalCallout type="summary">
                  <Markdown className="max-w-none">{lesson.summary}</Markdown>
                </EducationalCallout>
              )}

              <div className="border-t border-line pt-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant={done ? 'secondary' : 'primary'} aria-pressed={done} onClick={() => learning.toggleLesson(lesson.id)}>
                    <Check aria-hidden />
                    {done ? 'انجام شد (برای برگرداندن بزن)' : 'این درس را خواندم'}
                  </Button>
                  <span role="status" className="text-sm text-muted">{done ? 'در «یادگیری من» ثبت شد.' : ''}</span>
                </div>
                {done && (
                  <aside aria-labelledby="next-step" className="card mt-4 p-4" data-next-step>
                    <h2 id="next-step" className="flex items-center gap-2 text-lg font-extrabold">
                      <PartyPopper aria-hidden className="size-5 text-accent-ink" />
                      آفرین! قدم بعدی چیست؟
                    </h2>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                      {related.quizzes[0] && (
                        <li>
                          <Link to={routes.quiz(related.quizzes[0].id)} className="flex min-h-12 items-center gap-2 rounded-md border border-line bg-surface px-3 no-underline hover:border-primary">
                            <ClipboardCheck aria-hidden className="size-5 shrink-0 text-primary" />
                            <span><span className="block text-xs text-muted">خودت را بسنج</span>{related.quizzes[0].title}</span>
                          </Link>
                        </li>
                      )}
                      {related.exercises[0] && (
                        <li>
                          <Link to={routes.exercise(related.exercises[0].id)} className="flex min-h-12 items-center gap-2 rounded-md border border-line bg-surface px-3 no-underline hover:border-primary">
                            <ListChecks aria-hidden className="size-5 shrink-0 text-primary" />
                            <span><span className="block text-xs text-muted">تمرین عملی</span>{related.exercises[0].title}</span>
                          </Link>
                        </li>
                      )}
                      {next && (
                        <li>
                          <Link to={routes.module(next.grade, next.course, next.module, next.id)} className="flex min-h-12 items-center gap-2 rounded-md border border-line bg-surface px-3 no-underline hover:border-primary">
                            <ArrowLeft aria-hidden className="size-5 shrink-0 text-primary" />
                            <span><span className="block text-xs text-muted">درس بعدی</span>{next.title}</span>
                          </Link>
                        </li>
                      )}
                      {!related.quizzes[0] && !related.exercises[0] && !next && (
                        <li className="text-sm text-muted">این آخرین درس این بخش بود. از «درس‌ها» بخش بعدی را انتخاب کن.</li>
                      )}
                    </ul>
                  </aside>
                )}
              </div>

              <nav aria-label="درس قبلی و بعدی" className="grid gap-3 sm:grid-cols-2">
                {prev ? (
                  <Link to={routes.module(prev.grade, prev.course, prev.module, prev.id)} className="flex min-h-14 items-center gap-2 rounded-md border border-line bg-surface p-3 no-underline hover:border-primary">
                    <ArrowRight aria-hidden className="size-5 shrink-0" />
                    <span><span className="block text-xs text-muted">درس قبلی</span>{prev.title}</span>
                  </Link>
                ) : <span />}
                {next && (
                  <Link to={routes.module(next.grade, next.course, next.module, next.id)} className="flex min-h-14 items-center justify-end gap-2 rounded-md border border-line bg-surface p-3 text-end no-underline hover:border-primary">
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

        {showToc && (
          <nav aria-label="فهرست این صفحه" className="hidden xl:block">
            <div className="sticky top-24">
              <p className="mb-2 flex items-center gap-2 text-sm font-extrabold">
                <ListTree aria-hidden className="size-4 text-primary" />
                در این صفحه
              </p>
              <TocList headings={headings} />
            </div>
          </nav>
        )}
      </div>
    </>
  )
}
