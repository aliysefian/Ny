import { ArrowLeft, BookOpen, ChevronLeft, ClipboardCheck, FileQuestion, Layers, ListChecks, PlayCircle, UserRound, Wrench } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { Section } from '@/components/educational/Section'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { HeroIllustration } from '@/components/shared/HeroIllustration'
import { MetaLine, Duration } from '@/components/shared/Meta'
import { plainText } from '@/lib/text'
import { content, coursesOfGrade, getCourse, getLesson, GRADES, moduleTitle, site, teacher } from '@/content'
import { moduleProgress } from '@/features/courses/progress'
import { toolsMeta } from '@/features/educational-tools/meta'
import { useLearning } from '@/features/learning-progress/store'
import { resolveRecent } from '@/features/learning-progress/resolve'
import { gradeLabel } from '@/lib/labels'
import { formatPersianDate, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'
import { asset, cn } from '@/lib/utils'
import { JsonLd } from '@/components/shared/JsonLd'
import { websiteLd } from '@/lib/jsonld'

/** Grade accents: 10 indigo, 11 amber, 12 emerald (tokens in globals.css). */
const gradeTone: Record<number, { bar: string; soft: string; ink: string }> = {
  10: { bar: 'bg-grade-10', soft: 'bg-grade-10-soft', ink: 'text-grade-10-ink' },
  11: { bar: 'bg-grade-11', soft: 'bg-grade-11-soft', ink: 'text-grade-11-ink' },
  12: { bar: 'bg-grade-12', soft: 'bg-grade-12-soft', ink: 'text-grade-12-ink' },
}

interface Shortcut {
  icon: LucideIcon
  title: string
  description: string
  to: string
  count?: number
  unit?: string
}

export default function HomePage() {
  usePageMeta()
  const { progress } = useLearning()

  // Continue learning: the last lesson opened, plus the two most recent other items.
  const lastLesson = progress.recent.find((r) => r.kind === 'lesson' && getLesson(r.id))
  const lesson = lastLesson ? getLesson(lastLesson.id) : undefined
  const lessonCourse = lesson ? getCourse(lesson.course) : undefined
  const lessonModule = lesson ? moduleProgress(lesson.course, lesson.module, progress) : undefined
  const otherRecent = progress.recent
    .filter((r) => !(lastLesson && r.kind === lastLesson.kind && r.id === lastLesson.id))
    .map((r) => ({ r, resolved: resolveRecent(r) }))
    .filter((x) => x.resolved)
    .slice(0, 2)

  const latest = [
    ...content.lessons.map((l) => ({ kind: 'lesson' as const, id: l.id, title: l.title, date: l.updated ?? '', to: routes.module(l.grade, l.course, l.module, l.id), course: getCourse(l.course)?.title, module: l.module, grade: l.grade, minutes: l.estimatedMinutes, objectives: l.objectives, done: progress.completedLessons.includes(l.id) })),
    ...content.videos.map((v) => ({ kind: 'video' as const, id: v.id, title: v.title, date: v.updated ?? '', to: routes.video(v.id), course: getCourse(v.course)?.title, module: v.module, grade: v.grade, minutes: undefined, objectives: v.objectives, done: progress.completedVideos.includes(v.id) })),
  ]
    .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
    .slice(0, 5)
  const [featured, ...restLatest] = latest

  const shortcuts: Shortcut[] = [
    { icon: PlayCircle, title: 'آموزش ویدیویی', description: 'فیلم‌های کوتاه هر پودمان', to: routes.videos(), count: content.videos.length, unit: 'ویدیو' },
    { icon: ListChecks, title: 'تمرین عملی', description: 'قدم‌به‌قدم، با چک‌لیست', to: routes.exercises(), count: content.exercises.length, unit: 'تمرین' },
    { icon: ClipboardCheck, title: 'آزمون خودسنجی', description: 'با توضیح پاسخ هر سؤال', to: routes.quizzes(), count: content.quizzes.length, unit: 'آزمون' },
    { icon: FileQuestion, title: 'نمونه سؤالات', description: 'سؤال‌های امتحانی با پاسخ', to: routes.questions(), count: content.questionSets.reduce((n, s) => n + s.questions.length, 0), unit: 'سؤال' },
    { icon: Wrench, title: 'ابزارهای آموزشی', description: 'مبدل مبنا، زیرشبکه و…', to: routes.tools(), count: toolsMeta.length, unit: 'ابزار' },
  ]

  const announcements = [...content.announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.date > a.date ? 1 : -1)).slice(0, 3)
  const hasTeacherIntro = Boolean(teacher.introduction || teacher.subjects.length || teacher.photo)

  return (
    <>
      <JsonLd data={websiteLd()} />
      {/* ---------------------------------------------------------------- hero */}
      <section className="hero border-b border-line" aria-labelledby="hero-title">
        <div className="container-page grid items-center gap-8 py-10 md:py-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="mb-3 text-sm font-bold text-primary">هنرستان · رشتهٔ کامپیوتر · پایه‌های دهم تا دوازدهم</p>
            <h1 id="hero-title" className="text-[1.85rem] leading-[1.45] font-extrabold md:text-[2.5rem]">
              کامپیوتر را یاد بگیر، <span className="marker">تمرین کن</span> و مهارت بساز.
            </h1>
            <p className="mt-4 max-w-xl text-[1.0625rem] leading-9 text-muted md:text-lg">
              آموزش درس‌های تخصصی هنرستان، تمرین‌های عملی و نمونه سؤالات امتحانی برای هنرجویان رشتهٔ کامپیوتر.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to={lesson && lessonCourse ? routes.module(lesson.grade, lesson.course, lesson.module, lesson.id) : routes.courses()}>
                  {lesson ? 'ادامهٔ یادگیری' : 'شروع یادگیری'}
                  <ArrowLeft aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link to={routes.questions()}>نمونه سؤالات امتحانی</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted">بدون ثبت‌نام و بدون ورود. پیشرفتت فقط روی همین مرورگر ذخیره می‌شود.</p>
          </div>
          <HeroIllustration className="mx-auto hidden w-full max-w-md md:block lg:max-w-sm xl:max-w-md" />
        </div>
      </section>

      <div className="container-page space-y-14 py-10 md:space-y-16 md:py-14">
        {/* ------------------------------------------------------ grade selection */}
        <Section title="پایهٔ خودت را انتخاب کن" id="grades">
          <p className="-mt-2 mb-5 text-muted">هر پایه درس‌های خودش را دارد. از همان‌جا که امسال می‌خوانی شروع کن.</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {GRADES.map((g) => {
              const courses = coursesOfGrade(g)
              const tone = gradeTone[g]!
              const info = content.grades.find((x) => x.grade === g)
              return (
                <article key={g} className="card flex flex-col overflow-hidden" aria-labelledby={`grade-${g}-title`}>
                  <div className={cn('h-1.5', tone.bar)} aria-hidden />
                  <div className={cn('flex items-center justify-between gap-3 px-5 pt-4 pb-3', tone.ink)}>
                    <h3 id={`grade-${g}-title`} className="text-xl font-extrabold !text-inherit">{gradeLabel(g)}</h3>
                    <span className={cn('grid size-12 place-items-center rounded-md text-2xl font-extrabold', tone.soft)} aria-hidden>
                      {toPersianDigits(g)}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col px-5 pb-5">
                    {info && <p className="text-[0.95rem] leading-7 text-muted">{info.description}</p>}
                    <ul className="mt-3 mb-4 divide-y divide-line border-y border-line text-[0.95rem]">
                      {courses.map((c) => (
                        <li key={c.id}>
                          <Link to={routes.course(g, c.id)} className="flex min-h-10 items-center gap-2 py-1.5 text-ink no-underline hover:text-primary-dark">
                            <ChevronLeft aria-hidden className={cn('size-4 shrink-0', tone.ink)} />
                            <span className="min-w-0 flex-1">{c.title}</span>
                            <span className="text-xs text-muted">{toPersianDigits(c.modules.length)} پودمان</span>
                          </Link>
                        </li>
                      ))}
                      {courses.length === 0 && <li className="py-2 text-sm text-muted">درسی برای این پایه ثبت نشده است.</li>}
                    </ul>
                    <Link to={routes.grade(g)} className="mt-auto inline-flex min-h-11 items-center gap-1 font-bold">
                      درس‌های {gradeLabel(g)}
                      <ArrowLeft aria-hidden className="size-4" />
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </Section>

        {/* ----------------------------------------------------- continue learning */}
        {(lesson || otherRecent.length > 0) && (
          <Section title="ادامهٔ یادگیری" id="continue" more={{ to: routes.myLearning(), label: 'یادگیری من' }}>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
              {lesson && lessonCourse && lessonModule && (
                <article className="card p-5" aria-labelledby="continue-title">
                  <p className="text-sm font-bold text-primary">آخرین درس‌نامه‌ای که باز کردی</p>
                  <h3 id="continue-title" className="mt-1 text-xl font-extrabold">
                    <Link to={routes.module(lesson.grade, lesson.course, lesson.module, lesson.id)} className="text-ink no-underline hover:text-primary-dark hover:underline">
                      {lesson.title}
                    </Link>
                  </h3>
                  <MetaLine items={[gradeLabel(lesson.grade), lessonCourse.title, moduleTitle(lessonCourse, lesson.module), lastLesson && `آخرین بازدید: ${formatPersianDate(lastLesson.at)}`]} />
                  <div className="mt-4 max-w-sm">
                    <div className="mb-1 flex justify-between text-sm text-muted">
                      <span>پیشرفت این پودمان</span>
                      <span>{toPersianDigits(lessonModule.done)} از {toPersianDigits(lessonModule.total)} درس‌نامه</span>
                    </div>
                    <Progress value={lessonModule.percent} label={`پیشرفت ${moduleTitle(lessonCourse, lesson.module)}`} />
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button asChild>
                      <Link to={routes.module(lesson.grade, lesson.course, lesson.module, lesson.id)}>ادامه بده<ArrowLeft aria-hidden /></Link>
                    </Button>
                    <CompletedMark done={progress.completedLessons.includes(lesson.id)} label="خوانده شده" />
                  </div>
                </article>
              )}
              {otherRecent.length > 0 && (
                <div>
                  <h3 className="mb-1 text-sm font-bold text-muted">بازدیدهای اخیر</h3>
                  <ItemList label="بازدیدهای اخیر">
                    {otherRecent.map(({ r, resolved }) => (
                      <ItemRow key={`${r.kind}-${r.id}`} to={resolved!.to} title={resolved!.title} meta={<MetaLine items={[resolved!.kindLabel, formatPersianDate(r.at)]} />} />
                    ))}
                  </ItemList>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* --------------------------------------------------------- quick access */}
        <nav aria-label="دسترسی سریع">
          <ul className="grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x lg:divide-x-reverse">
            {shortcuts.map((s) => (
              <li key={s.to}>
                <Link to={s.to} className="flex min-h-20 items-center gap-3 px-3 py-4 text-ink no-underline hover:bg-primary-soft hover:text-primary-dark">
                  <s.icon aria-hidden className="size-7 shrink-0 text-primary" strokeWidth={1.6} />
                  <span className="min-w-0">
                    <span className="block font-bold">{s.title}</span>
                    <span className="block text-sm text-muted">{s.description}</span>
                    {s.count !== undefined && s.count > 0 && <span className="block text-xs text-muted">{toPersianDigits(s.count)} {s.unit}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* ------------------------------------------------------- latest content */}
        <Section title="آخرین آموزش‌ها" id="latest" more={{ to: routes.courses(), label: 'همهٔ درس‌ها' }}>
          {featured ? (
            <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
              <article className="border-s-4 border-accent ps-5">
                <p className="text-sm font-bold text-primary">{featured.kind === 'video' ? 'ویدیو' : 'درس‌نامه'} · {gradeLabel(featured.grade)}</p>
                <h3 className="mt-1 text-2xl leading-snug font-extrabold">
                  <Link to={featured.to} className="text-ink no-underline hover:text-primary-dark hover:underline">{featured.title}</Link>
                </h3>
                <MetaLine items={[featured.course, `پودمان ${toPersianDigits(featured.module)}`, featured.minutes && <Duration key="t" minutes={featured.minutes} />]} />
                {featured.objectives.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 ps-5 marker:text-primary">
                    {featured.objectives.slice(0, 3).map((o) => <li key={o}>{o}</li>)}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button asChild variant="secondary" size="sm"><Link to={featured.to}>{featured.done ? 'دوباره ببین' : 'شروع آموزش'}</Link></Button>
                  {featured.done && <CompletedMark done label={featured.kind === 'video' ? 'دیده شده' : 'خوانده شده'} />}
                </div>
              </article>
              {restLatest.length > 0 && (
                <ItemList label="آموزش‌های دیگر">
                  {restLatest.map((x) => (
                    <ItemRow
                      key={`${x.kind}-${x.id}`}
                      to={x.to}
                      title={x.title}
                      leading={x.kind === 'video' ? <PlayCircle aria-hidden className="size-5" /> : <BookOpen aria-hidden className="size-5" />}
                      meta={<MetaLine items={[x.kind === 'video' ? 'ویدیو' : 'درس‌نامه', x.course, `پودمان ${toPersianDigits(x.module)}`, x.minutes && <Duration key="d" minutes={x.minutes} />]} />}
                      trailing={x.done ? <CompletedMark done label="" /> : undefined}
                    />
                  ))}
                </ItemList>
              )}
            </div>
          ) : (
            <p className="text-muted">هنوز آموزشی اضافه نشده است.</p>
          )}
        </Section>

        {/* ------------------------------------------------- exam preparation */}
        <Section title="آمادگی برای امتحان" id="exam-prep">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <p className="max-w-md leading-8 text-muted">
              قبل از امتحان، اول پودمان‌ها را مرور کن، بعد نمونه سؤال‌ها را حل کن و در آخر با یک آزمون خودسنجی ببین کجا هنوز ضعف داری.
            </p>
            <ol className="divide-y divide-line border-y border-line">
              {[
                { n: 1, icon: Layers, title: 'مرور پودمان‌ها', desc: 'فهرست درس‌نامه‌های هر پودمان را از اول تا آخر بخوان.', to: routes.courses() },
                { n: 2, icon: FileQuestion, title: 'نمونه سؤالات امتحانی', desc: `${toPersianDigits(content.questionSets.length)} مجموعه با پاسخ‌نامه و امکان چاپ.`, to: routes.questions() },
                { n: 3, icon: ListChecks, title: 'تمرین‌های عملی', desc: 'سؤال‌های عملی امتحان بدون تمرین جواب نمی‌دهند.', to: routes.exercises() },
                { n: 4, icon: ClipboardCheck, title: 'آزمون‌های خودسنجی', desc: 'نتیجه و توضیح هر سؤال را همان لحظه ببین.', to: routes.quizzes() },
              ].map((s) => (
                <li key={s.to}>
                  <Link to={s.to} className="flex min-h-16 items-center gap-4 py-3 text-ink no-underline hover:text-primary-dark">
                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-sm font-extrabold text-primary-dark" aria-hidden>{toPersianDigits(s.n)}</span>
                    <s.icon aria-hidden className="size-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{s.title}</span>
                      <span className="block text-sm text-muted">{s.desc}</span>
                    </span>
                    <ChevronLeft aria-hidden className="size-4 shrink-0 text-line-strong" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* ------------------------------------------------------------- tools */}
        <Section title="ابزارهای آموزشی" id="tools" more={{ to: routes.tools(), label: 'همهٔ ابزارها' }}>
          <ul className="grid border-t border-line md:grid-cols-2 md:gap-x-8 xl:grid-cols-3">
            {toolsMeta.map((t) => (
              <li key={t.id} className="border-b border-line">
                <Link to={routes.tool(t.id)} className="flex min-h-20 items-start gap-3 py-4 text-ink no-underline hover:text-primary-dark">
                  <t.icon aria-hidden className="mt-1 size-6 shrink-0 text-primary" strokeWidth={1.75} />
                  <span className="min-w-0">
                    <span className="block font-bold">{t.title}</span>
                    <span className="block text-sm leading-6 text-muted">{t.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        {/* -------------------------------------------- teacher + announcements */}
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <Section title="دربارهٔ معلم" id="teacher">
            <div className="flex items-start gap-4">
              {teacher.photo ? (
                <img src={asset(teacher.photo)} alt={teacher.photoAlt ?? teacher.name} loading="lazy" className="size-20 shrink-0 rounded-md border border-line object-cover" />
              ) : (
                <span className="grid size-16 shrink-0 place-items-center rounded-md bg-primary-soft text-primary" aria-hidden>
                  <UserRound className="size-8" strokeWidth={1.5} />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-lg font-extrabold">{teacher.name}</p>
                <p className="text-sm text-muted">هنرآموز رشتهٔ کامپیوتر هنرستان</p>
                {teacher.introduction ? (
                  <p className="mt-2 line-clamp-3 text-[0.95rem] leading-7 text-muted">{plainText(teacher.introduction)}</p>
                ) : (
                  <p className="mt-2 text-[0.95rem] leading-7 text-muted">{site.description}</p>
                )}
                {teacher.subjects.length > 0 && <p className="mt-2 text-sm text-muted">تدریس: {teacher.subjects.join('، ')}</p>}
                <Link to={routes.about()} className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-bold">
                  {hasTeacherIntro ? 'بیشتر دربارهٔ معلم' : 'دربارهٔ این سایت'}
                  <ArrowLeft aria-hidden className="size-4" />
                </Link>
              </div>
            </div>
          </Section>

          <Section title="اطلاعیه‌ها و منابع" id="news" more={{ to: routes.announcements(), label: 'همهٔ اطلاعیه‌ها' }}>
            {announcements.length ? (
              <ItemList label="اطلاعیه‌ها">
                {announcements.map((a) => (
                  <ItemRow key={a.id} to={routes.announcements()} title={a.title} meta={<MetaLine items={[formatPersianDate(a.date), a.pinned && 'مهم']} />} summary={plainText(a.body).slice(0, 120)} />
                ))}
              </ItemList>
            ) : (
              <p className="text-muted">اطلاعیهٔ جدیدی وجود ندارد.</p>
            )}
            {content.resources.length > 0 && (
              <p className="mt-4 text-sm text-muted">
                منابع پرکاربرد:{' '}
                {content.resources.slice(0, 3).map((r, i) => (
                  <span key={r.id}>{i > 0 && ' · '}<Link to={routes.resources()}>{r.title}</Link></span>
                ))}
              </p>
            )}
          </Section>
        </div>
      </div>
    </>
  )
}
