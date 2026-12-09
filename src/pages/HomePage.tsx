import { ArrowLeft, ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Section } from '@/components/educational/Section'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { Button } from '@/components/ui/button'
import { HeroIllustration } from '@/components/shared/HeroIllustration'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { plainText } from '@/lib/text'
import { content, coursesOfGrade, getCourse, GRADES } from '@/content'
import { toolsMeta } from '@/features/educational-tools/meta'
import { useLearning } from '@/features/learning-progress/store'
import { resolveRecent } from '@/features/learning-progress/resolve'
import { exerciseCategoryLabels, gradeLabel, termLabels } from '@/lib/labels'
import { formatPersianDate, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'
import { cn } from '@/lib/utils'

const gradeTone: Record<number, string> = {
  10: 'bg-primary-soft text-primary-dark',
  11: 'bg-accent-soft text-accent-ink',
  12: 'bg-primary-dark text-white',
}

export default function HomePage() {
  usePageMeta()
  const { progress } = useLearning()
  const recent = progress.recent.map((r) => ({ r, resolved: resolveRecent(r) })).filter((x) => x.resolved).slice(0, 3)

  const latest = [
    ...content.lessons.map((l) => ({ kind: 'lesson' as const, id: l.id, title: l.title, date: l.updated ?? '', to: routes.module(l.grade, l.course, l.module, l.id), course: getCourse(l.course)?.title, grade: l.grade, minutes: l.estimatedMinutes, objectives: l.objectives })),
    ...content.videos.map((v) => ({ kind: 'video' as const, id: v.id, title: v.title, date: v.updated ?? '', to: routes.video(v.id), course: getCourse(v.course)?.title, grade: v.grade, minutes: undefined, objectives: v.objectives })),
  ]
    .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
    .slice(0, 5)
  const [featured, ...restLatest] = latest

  const dayIndex = new Date().getDate()
  const exercise = content.exercises.length ? content.exercises[dayIndex % content.exercises.length] : undefined
  const quiz = content.quizzes.length ? content.quizzes[dayIndex % content.quizzes.length] : undefined

  return (
    <>
      <section className="border-b border-line">
        <div className="container-page grid items-center gap-8 py-10 md:py-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="mb-3 text-sm font-bold text-primary">هنرستان · رشتهٔ کامپیوتر</p>
            <h1 className="text-[2rem] leading-[1.4] font-extrabold md:text-[2.875rem]">
              آموزش کامپیوتر،
              <br />
              <span className="marker">ساده و کاربردی</span>
            </h1>
            <p className="mt-5 max-w-xl text-[1.0625rem] leading-9 text-muted md:text-lg">
              اینجا می‌تونی درس‌های هنرستان، فیلم‌های آموزشی، تمرین‌های عملی و نمونه سؤالات رو پیدا کنی و قدم‌به‌قدم مهارت‌های کامپیوتری خودت رو بهتر کنی.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to={routes.courses()}>مشاهده درس‌ها</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link to={routes.questions()}>نمونه سؤالات</Link>
              </Button>
            </div>
            <p className="mt-5 text-sm text-muted">بدون ثبت‌نام و بدون ورود. پیشرفتت فقط روی همین دستگاه ذخیره می‌شود.</p>
          </div>
          <HeroIllustration className="mx-auto w-full max-w-lg lg:max-w-none" />
        </div>
      </section>

      <div className="container-page space-y-14 py-12 md:space-y-16 md:py-16">
        <Section title="امروز چی یاد بگیریم؟" id="grades">
          <p className="-mt-2 mb-5 text-muted">پایهٔ خودت رو انتخاب کن و یادگیری رو شروع کن.</p>
          <div className="grid overflow-hidden rounded-md border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-x-reverse md:divide-line">
            {GRADES.map((g) => {
              const courses = coursesOfGrade(g)
              return (
                <article key={g} className="flex flex-col border-b border-line last:border-b-0 md:border-b-0">
                  <div className={cn('flex items-end justify-between px-5 py-4', gradeTone[g])}>
                    <span className="text-6xl leading-none font-extrabold" aria-hidden>
                      {toPersianDigits(g)}
                    </span>
                    <h3 className="text-lg font-extrabold !text-inherit">{gradeLabel(g)}</h3>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[0.95rem] leading-7 text-muted">{content.grades.find((x) => x.grade === g)?.description}</p>
                    <ul className="mt-3 mb-4 space-y-1 text-[0.95rem]">
                      {courses.map((c) => (
                        <li key={c.id}>
                          <Link to={routes.course(g, c.id)} className="inline-flex min-h-8 items-start gap-1 text-ink hover:text-primary-dark">
                            <ChevronLeft aria-hidden className="mt-1.5 size-4 shrink-0 text-accent-ink" />
                            {c.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to={routes.grade(g)}
                      className="mt-auto inline-flex min-h-11 items-center gap-1 font-bold"
                    >
                      درس‌های {gradeLabel(g)}
                      <ArrowLeft aria-hidden className="size-4" />
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </Section>

        {recent.length > 0 && (
          <Section title="ادامه یادگیری" id="continue" more={{ to: routes.myLearning(), label: 'یادگیری من' }}>
            <ItemList>
              {recent.map(({ r, resolved }) => (
                <ItemRow key={`${r.kind}-${r.id}`} to={resolved!.to} title={resolved!.title} meta={<MetaLine items={[resolved!.kindLabel, `آخرین بازدید: ${formatPersianDate(r.at)}`]} />} />
              ))}
            </ItemList>
          </Section>
        )}

        <Section title="آخرین آموزش‌ها" id="latest" more={{ to: routes.courses(), label: 'همهٔ درس‌ها' }}>
          {featured ? (
            <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
              <article className="border-s-4 border-accent ps-5">
                <p className="text-sm font-bold text-primary">{featured.kind === 'video' ? 'ویدیو' : 'درس‌نامه'} · {gradeLabel(featured.grade)}</p>
                <h3 className="mt-1 text-2xl leading-snug font-extrabold">
                  <Link to={featured.to} className="text-ink no-underline hover:text-primary-dark hover:underline">
                    {featured.title}
                  </Link>
                </h3>
                {featured.course && <p className="mt-1 text-muted">{featured.course}</p>}
                {featured.objectives.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 ps-5 marker:text-primary">
                    {featured.objectives.slice(0, 3).map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                )}
                <Button asChild variant="secondary" size="sm" className="mt-4">
                  <Link to={featured.to}>شروع آموزش</Link>
                </Button>
              </article>
              {restLatest.length > 0 && (
                <ItemList label="آموزش‌های دیگر">
                  {restLatest.map((x) => (
                    <ItemRow key={`${x.kind}-${x.id}`} to={x.to} title={x.title} meta={<MetaLine items={[x.kind === 'video' ? 'ویدیو' : 'درس‌نامه', x.course, x.minutes && <Duration minutes={x.minutes} />]} />} />
                  ))}
                </ItemList>
              )}
            </div>
          ) : (
            <p className="text-muted">هنوز آموزشی اضافه نشده است.</p>
          )}
        </Section>

        {(exercise || quiz) && (
          <div className="grid gap-10 lg:grid-cols-2">
            {exercise && (
              <Section title="تمرین پیشنهادی" id="exercise">
                <article className="rounded-md border border-line bg-surface p-5">
                  <p className="text-sm font-bold text-primary">{exerciseCategoryLabels[exercise.category]}</p>
                  <h3 className="mt-1 text-xl font-extrabold">{exercise.title}</h3>
                  <p className="mt-2 leading-8 text-muted">{exercise.objective}</p>
                  <div className="mt-3">
                    <MetaLine items={[<DifficultyMark key="d" level={exercise.difficulty} />, <Duration key="t" minutes={exercise.estimatedMinutes} />, `${toPersianDigits(exercise.steps.length)} مرحله`]} />
                  </div>
                  <Button asChild className="mt-4">
                    <Link to={routes.exercise(exercise.id)}>شروع تمرین</Link>
                  </Button>
                </article>
              </Section>
            )}
            {quiz && (
              <Section title="آزمون خودسنجی" id="quiz">
                <article className="rounded-md border border-line bg-surface p-5">
                  <p className="text-sm font-bold text-primary">{gradeLabel(quiz.grade)} · {getCourse(quiz.course)?.title}</p>
                  <h3 className="mt-1 text-xl font-extrabold">{quiz.title}</h3>
                  {quiz.description && <p className="mt-2 leading-8 text-muted">{quiz.description}</p>}
                  <div className="mt-3">
                    <MetaLine items={[`${toPersianDigits(quiz.questions.length)} سؤال`, quiz.timeLimitMinutes && `${toPersianDigits(quiz.timeLimitMinutes)} دقیقه`]} />
                  </div>
                  <Button asChild variant="secondary" className="mt-4">
                    <Link to={routes.quiz(quiz.id)}>شروع آزمون</Link>
                  </Button>
                </article>
              </Section>
            )}
          </div>
        )}

        {content.questionSets.length > 0 && (
          <Section title="نمونه سؤالات امتحانی" id="questions" more={{ to: routes.questions(), label: 'بانک سؤالات' }}>
            <ItemList>
              {content.questionSets.slice(0, 4).map((s) => (
                <ItemRow
                  key={s.id}
                  to={routes.questionSet(s.id)}
                  title={s.title}
                  meta={<MetaLine items={[gradeLabel(s.grade), termLabels[s.term], `${toPersianDigits(s.questions.length)} سؤال`]} />}
                />
              ))}
            </ItemList>
          </Section>
        )}

        <div className="grid gap-10 lg:grid-cols-2">
          <Section title="اطلاعیه‌های آموزشی" id="news" more={{ to: routes.announcements(), label: 'همهٔ اطلاعیه‌ها' }}>
            {content.announcements.length ? (
              <ItemList>
                {content.announcements.slice(0, 3).map((a) => (
                  <ItemRow key={a.id} to={routes.announcements()} title={a.title} meta={<MetaLine items={[formatPersianDate(a.date)]} />} summary={plainText(a.body).slice(0, 110)} />
                ))}
              </ItemList>
            ) : (
              <p className="text-muted">اطلاعیهٔ جدیدی وجود ندارد.</p>
            )}
          </Section>
          <Section title="منابع پرکاربرد" id="resources" more={{ to: routes.resources(), label: 'همهٔ منابع' }}>
            {content.resources.length ? (
              <ItemList>
                {content.resources.slice(0, 3).map((r) => (
                  <ItemRow key={r.id} to={routes.resources()} title={r.title} summary={r.description.slice(0, 110)} />
                ))}
              </ItemList>
            ) : (
              <p className="text-muted">هنوز منبعی اضافه نشده است.</p>
            )}
          </Section>
        </div>

        <Section title="ابزارهای آموزشی" id="tools" more={{ to: routes.tools(), label: 'همهٔ ابزارها' }}>
          <ul className="grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x lg:divide-x-reverse">
            {toolsMeta.map((t) => (
              <li key={t.id}>
                <Link to={routes.tool(t.id)} className="flex min-h-16 items-center gap-3 px-3 py-3 text-ink no-underline hover:bg-primary-soft hover:text-primary-dark">
                  <t.icon aria-hidden className="size-6 shrink-0 text-primary" strokeWidth={1.75} />
                  <span className="text-[0.95rem] leading-6 font-medium">{t.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}
