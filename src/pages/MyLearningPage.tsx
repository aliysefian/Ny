import { Download, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Section } from '@/components/educational/Section'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { content, coursesOfGrade, getExercise, getLesson, getQuiz, getResource, getVideo, GRADES, pick } from '@/content'
import { Progress } from '@/components/ui/progress'
import { courseProgress, gradeProgress } from '@/features/courses/progress'
import { gradeLabel } from '@/lib/labels'
import { learning, useLearning } from '@/features/learning-progress/store'
import { resolveRecent } from '@/features/learning-progress/resolve'
import { formatPersianDate, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'

const Empty = ({ children }: { children: string }) => <p className="rounded-md border border-dashed border-line-strong bg-surface p-4 text-muted">{children}</p>

export default function MyLearningPage() {
  usePageMeta('یادگیری من', 'پیشرفت، ذخیره‌ها و نتیجهٔ آزمون‌های تو', { noindex: true })
  const { progress, persistent, recovered } = useLearning()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const recent = progress.recent.map((r) => ({ r, resolved: resolveRecent(r) })).filter((x) => x.resolved).slice(0, 6)
  const lessons = pick(progress.completedLessons, getLesson)
  const savedLessons = pick(progress.savedLessons, getLesson)
  const videos = pick(progress.savedVideos, getVideo)
  const resources = pick(progress.savedResources, getResource)
  const exercises = pick(progress.savedExercises, getExercise)
  const attempts = [...progress.quizAttempts].reverse().slice(0, 8)
  const exerciseProgress = Object.entries(progress.exerciseSteps).map(([id, steps]) => ({ ex: getExercise(id), done: steps.length })).filter((x) => x.ex && x.done > 0)

  const doExport = () => {
    const blob = new Blob([learning.exportJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `learning-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMessage({ ok: true, text: 'فایل پیشرفت ذخیره شد.' })
  }

  const doImport = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 1_000_000) return setMessage({ ok: false, text: 'این فایل خیلی بزرگ است.' })
    const result = learning.importJson(await file.text())
    setMessage(result.ok ? { ok: true, text: 'پیشرفت با موفقیت بازیابی شد.' } : { ok: false, text: result.error })
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <>
      <PageHeader title="یادگیری من" description="پیشرفتت اینجا جمع می‌شود. همه‌چیز فقط روی همین مرورگر ذخیره شده است." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'یادگیری من' }]} />
      <div className="container-page space-y-12 py-10">
        <div className="max-w-3xl space-y-3">
          <p className="rounded-md border-s-4 border-accent bg-accent-soft p-4 leading-8">
            پیشرفت تو فقط در <strong>همین مرورگر و روی همین دستگاه</strong> ذخیره می‌شود و خودکار به دستگاه دیگر منتقل نمی‌شود. اگر داده‌های مرورگر را پاک کنی، از بین می‌رود. برای انتقال یا نگهداری، از «ذخیرهٔ پیشرفت» پایین صفحه کمک بگیر.
          </p>
          {!persistent && <p role="alert" className="rounded-md border-s-4 border-danger bg-danger-soft p-4">ذخیره‌سازی مرورگر در دسترس نیست (شاید حالت خصوصی فعال است). پیشرفتت فقط تا بستن این صفحه می‌ماند.</p>}
          {recovered && <p role="status" className="rounded-md border-s-4 border-danger bg-danger-soft p-4">اطلاعات ذخیره‌شدهٔ قبلی خراب بود و از نو شروع شد.</p>}
        </div>

        {content.lessons.length > 0 && (
          <Section title="پیشرفت درس‌ها" id="progress">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {GRADES.map((g) => {
                const gp = gradeProgress(g, progress)
                const courses = coursesOfGrade(g).map((c) => ({ c, p: courseProgress(c.id, progress) })).filter((x) => x.p.total > 0)
                return (
                  <section key={g} aria-labelledby={`progress-${g}`} className="card min-w-0 p-4">
                    <h3 id={`progress-${g}`} className="flex items-center justify-between font-extrabold">
                      <Link to={routes.grade(g)} className="text-ink no-underline hover:text-primary-dark">{gradeLabel(g)}</Link>
                      <span className="text-sm font-medium text-muted">{toPersianDigits(gp.done)} از {toPersianDigits(gp.total)}</span>
                    </h3>
                    <Progress value={gp.percent} label={`پیشرفت ${gradeLabel(g)}`} className="mt-2" />
                    {courses.length > 0 && (
                      <ul className="mt-3 space-y-1.5 text-sm">
                        {courses.map(({ c, p }) => (
                          <li key={c.id} className="flex items-center justify-between gap-2">
                            <Link to={routes.course(g, c.id)} className="min-w-0 truncate text-ink no-underline hover:text-primary-dark">{c.title}</Link>
                            <span className="shrink-0 text-muted">{toPersianDigits(p.done)}/{toPersianDigits(p.total)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )
              })}
            </div>
            <p className="mt-3 text-sm text-muted">پیشرفت از روی درس‌نامه‌هایی که «خواندم» زده‌ای حساب می‌شود؛ عدد ساختگی ندارد.</p>
          </Section>
        )}

        <Section title="ادامه یادگیری" id="continue">
          {recent.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {recent.map(({ r, resolved }) => (
                <li key={`${r.kind}-${r.id}`} className="py-3">
                  <Link to={resolved!.to} className="font-bold">{resolved!.title}</Link>
                  <MetaLine items={[resolved!.kindLabel, formatPersianDate(r.at)]} />
                </li>
              ))}
            </ul>
          ) : <Empty>هنوز چیزی را باز نکرده‌ای. از «درس‌ها» شروع کن.</Empty>}
        </Section>

        <div className="grid gap-12 lg:grid-cols-2">
          <Section title="ذخیره‌شده‌ها" id="saved">
            {savedLessons.length + videos.length + resources.length + exercises.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {savedLessons.map((l) => <li key={l.id} className="py-3"><Link to={routes.module(l.grade, l.course, l.module, l.id)} className="font-bold">{l.title}</Link><MetaLine items={['درس‌نامه']} /></li>)}
                {videos.map((v) => <li key={v.id} className="py-3"><Link to={routes.video(v.id)} className="font-bold">{v.title}</Link><MetaLine items={['ویدیو']} /></li>)}
                {exercises.map((e) => <li key={e.id} className="py-3"><Link to={routes.exercise(e.id)} className="font-bold">{e.title}</Link><MetaLine items={['تمرین']} /></li>)}
                {resources.map((r) => <li key={r.id} className="py-3"><Link to={routes.resources()} className="font-bold">{r.title}</Link><MetaLine items={['منبع']} /></li>)}
              </ul>
            ) : <Empty>با دکمهٔ «ذخیره» در صفحهٔ درس‌نامه‌ها، ویدیوها، تمرین‌ها و منابع، آن‌ها را اینجا نگه دار.</Empty>}
          </Section>
          <Section title="درس‌های خوانده‌شده" id="done">
            {lessons.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {lessons.map((l) => <li key={l.id} className="py-3"><Link to={routes.module(l.grade, l.course, l.module, l.id)} className="font-bold">{l.title}</Link></li>)}
              </ul>
            ) : <Empty>بعد از خواندن هر درس‌نامه، دکمهٔ «این درس را خواندم» را بزن.</Empty>}
          </Section>
        </div>

        <div className="grid gap-12 lg:grid-cols-2">
          <Section title="تمرین‌های در جریان" id="exercises">
            {exerciseProgress.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {exerciseProgress.map(({ ex, done }) => (
                  <li key={ex!.id} className="py-3"><Link to={routes.exercise(ex!.id)} className="font-bold">{ex!.title}</Link><MetaLine items={[`${toPersianDigits(done)} از ${toPersianDigits(ex!.steps.length)} مرحله`]} /></li>
                ))}
              </ul>
            ) : <Empty>هنوز مرحله‌ای از تمرین‌ها را تیک نزده‌ای.</Empty>}
          </Section>
          <Section title="نتیجهٔ آخرین آزمون‌ها" id="quizzes">
            {attempts.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {attempts.map((a) => (
                  <li key={`${a.quizId}-${a.at}`} className="flex justify-between gap-3 py-3">
                    <span><Link to={routes.quiz(a.quizId)} className="font-bold">{getQuiz(a.quizId)?.title ?? a.quizId}</Link><MetaLine items={[formatPersianDate(a.at)]} /></span>
                    <span className="font-bold whitespace-nowrap">{toPersianDigits(a.correct)} از {toPersianDigits(a.total)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty>هنوز آزمونی نداده‌ای.</Empty>}
          </Section>
        </div>

        <Section title="مدیریت اطلاعات" id="data">
          <div className="max-w-3xl space-y-4">
            <p className="leading-8 text-muted">می‌توانی پیشرفتت را در یک فایل ذخیره کنی و بعداً روی همین یا دستگاه دیگر برگردانی. فایل فقط روی دستگاه خودت ساخته می‌شود و جایی ارسال نمی‌شود.</p>
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={doExport}><Download aria-hidden />ذخیرهٔ پیشرفت (فایل JSON)</Button>
              <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload aria-hidden />بازیابی از فایل</Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="انتخاب فایل پیشرفت" onChange={(e) => doImport(e.target.files?.[0])} />
              <Button variant="danger" onClick={() => setConfirmReset(true)}><Trash2 aria-hidden />پاک کردن همهٔ اطلاعات</Button>
            </div>
            <p role="status" className={message ? (message.ok ? 'font-medium text-success' : 'font-medium text-danger') : 'sr-only'}>{message?.text}</p>
          </div>
        </Section>
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent className="inset-x-0 top-[20vh] mx-auto w-[min(26rem,92vw)] rounded-lg p-6">
          <DialogTitle className="text-lg font-extrabold">پاک کردن همهٔ اطلاعات؟</DialogTitle>
          <DialogDescription className="mt-2 leading-8 text-muted">درس‌های خوانده‌شده، ذخیره‌ها، پیشرفت تمرین‌ها و نتیجهٔ آزمون‌ها پاک می‌شوند. این کار برگشت‌پذیر نیست.</DialogDescription>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="danger" onClick={() => { learning.reset(); setConfirmReset(false); setMessage({ ok: true, text: 'همهٔ اطلاعات پاک شد.' }) }}>بله، پاک کن</Button>
            <DialogClose asChild><Button variant="secondary">انصراف</Button></DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
