import { CircleCheck, CircleX, Download, Info, Timer } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatMinutes, formatPersianDate } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { buildMachine } from '../curriculum/build'
import { buildPaper, exams, getExam, gradeExam, type ExamDefinition } from '../curriculum/exams'
import { download } from '../components/download'
import { Mixed } from '../components/RichText'
import { useMachine } from '../components/useTerminal'
import { Confirm, Workbench } from '../components/Workbench'
import { bestExam } from '../storage/stats'
import type { ExamAttempt, ExamSession } from '../storage/schema'
import { lab, machineKey, removeMachine, useLabState } from '../storage/store'
import { fa, Loading } from './shared'

export function ExamMode() {
  const { profile } = useLabState()
  return <Exam key={profile.id} />
}
function Exam() {
  const [session, setSession] = useState(() => lab.examSession())
  const [result, setResult] = useState<ExamAttempt | null>(null)
  const exam = getExam(session?.examId)

  const start = async (definition: ExamDefinition, timed: boolean, hintsAllowed: boolean) => {
    // A fresh computer for every attempt.
    await removeMachine(machineKey('exam'))
    const next: ExamSession = { version: 1, examId: definition.id, seed: crypto.getRandomValues(new Uint32Array(1))[0]!, startedAt: Date.now(), timed, hintsAllowed, hints: [] }
    lab.setExamSession(next)
    setResult(null)
    setSession(next)
  }
  const finish = useCallback((attempt: ExamAttempt | null) => {
    lab.setExamSession(null)
    if (attempt) lab.addExam(attempt)
    setSession(null)
    setResult(attempt)
    void removeMachine(machineKey('exam'))
  }, [])

  if (session && exam) return <Paper key={session.seed} exam={exam} session={session} onSession={(s) => { lab.setExamSession(s); setSession(s) }} onFinish={finish} />
  if (result) return <Result attempt={result} onClose={() => setResult(null)} onRetry={() => void start(getExam(result.examId)!, true, false)} />
  return <Setup onStart={(...a) => void start(...a)} onOpen={setResult} />
}

function Setup({ onStart, onOpen }: { onStart: (exam: ExamDefinition, timed: boolean, hints: boolean) => void; onOpen: (a: ExamAttempt) => void }) {
  const { progress } = useLabState()
  const [timed, setTimed] = useState(true)
  const [hints, setHints] = useState(false)
  return (
    <div className="space-y-6 leading-8">
      <p className="flex gap-2 rounded-md border border-line bg-surface p-4"><Info aria-hidden className="mt-1.5 size-5 shrink-0 text-primary" /><span>این آزمون فقط برای <strong>خودارزیابی</strong> است. همه‌چیز روی همین دستگاه حساب می‌شود و کسی که بخواهد می‌تواند نتیجه را دست‌کاری کند؛ پس نمرهٔ رسمی نیست.</span></p>
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="font-extrabold">تنظیم آزمون</legend>
        <label className="inline-flex min-h-10 items-center gap-2"><input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} />زمان‌دار باشد</label>
        <label className="inline-flex min-h-10 items-center gap-2"><input type="checkbox" checked={hints} onChange={(e) => setHints(e.target.checked)} />راهنمایی مجاز باشد (در کارنامه نوشته می‌شود)</label>
      </fieldset>
      <ul className="grid gap-4 md:grid-cols-2">
        {exams.map((e) => {
          const best = bestExam(progress, e.id)
          return (
            <li key={e.id} className="card p-5">
              <h3 className="text-lg font-extrabold">{e.titleFa}</h3>
              <p className="text-muted">{e.descriptionFa}</p>
              <p className="text-sm">{fa(e.core + e.extra)} سؤال عملی · {timed ? formatMinutes(e.minutes) : 'بدون محدودیت زمان'}{best > 0 && ` · بهترین نتیجه: ${fa(best)}٪`}</p>
              <p className="text-sm text-muted">سؤال‌ها و عددها هر بار عوض می‌شوند. جواب‌ها فقط بعد از پایان نشان داده می‌شوند.</p>
              <Button className="mt-3" onClick={() => onStart(e, timed, hints)}>شروع {e.titleFa}</Button>
            </li>
          )
        })}
      </ul>
      {progress.exams.length > 0 && (
        <section aria-labelledby="exam-history">
          <h3 id="exam-history" className="font-extrabold">آزمون‌های قبلی</h3>
          <ul className="divide-y divide-line border-y border-line">
            {[...progress.exams].reverse().slice(0, 10).map((a) => (
              <li key={a.at} className="flex flex-wrap items-center gap-3 py-1 text-sm"><span>{getExam(a.examId)?.titleFa}</span><span className="text-muted">{formatPersianDate(a.at)}</span><strong>{fa(percent(a))}٪</strong><Button variant="ghost" size="sm" onClick={() => onOpen(a)}>کارنامه</Button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
const percent = (a: ExamAttempt) => Math.round((a.score / a.total) * 100)
const clock = (seconds: number) => fa(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)

function Paper({ exam, session, onSession, onFinish }: { exam: ExamDefinition; session: ExamSession; onSession: (s: ExamSession) => void; onFinish: (a: ExamAttempt | null) => void }) {
  const paper = useMemo(() => buildPaper(exam, session.seed), [exam, session.seed])
  const build = useCallback(() => buildMachine(paper.environment), [paper])
  const machine = useMachine('exam', build)
  const [asking, setAsking] = useState<'submit' | 'leave' | null>(null)
  const limit = exam.minutes * 60
  const term = machine.lab?.term

  const submit = useCallback((timedOut: boolean) => {
    if (!term) return
    const r = gradeExam(paper, term.machine)
    const seconds = Math.max(0, Math.round((Date.now() - session.startedAt) / 1000))
    onFinish({ examId: exam.id, seed: session.seed, at: Date.now(), seconds: timedOut ? limit : seconds, score: r.score, total: r.total, hintsUsed: session.hints.length, timedOut, tasks: r.tasks })
  }, [term, paper, session, exam, limit, onFinish])

  if (!term) return <Loading />
  return (
    <>
      <Workbench
        term={term}
        last={machine.last}
        onDismiss={machine.dismiss}
        assist={false}
        bare
        guideLabel="سؤال‌ها"
        resetText="رایانهٔ آزمون به حالت اول برمی‌گردد و کارهایی که تا الان کرده‌ای پاک می‌شود. زمان ادامه دارد."
        onReset={() => void machine.reset()}
        guide={
          <div className="space-y-4 leading-8">
            <div className="sticky -top-4 z-10 -mx-4 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-2">
              <h2 className="flex-1 font-extrabold">{exam.titleFa}</h2>
              {session.timed && <Clock end={session.startedAt + limit * 1000} onEnd={submit} />}
            </div>
            <p className="text-sm text-muted">ترتیب آزاد است. درستی کارها تا پایان آزمون نشان داده نمی‌شود؛ خودت با ls و cat بررسی کن.</p>
            <ol className="space-y-3">
              {paper.tasks.map((t, i) => (
                <li key={t.id} className="rounded-md border border-line p-3" data-task={t.id}>
                  <h3 className="font-bold">{fa(i + 1)}. {t.titleFa} <span className="text-sm font-normal text-muted">({fa(t.points)} نمره)</span></h3>
                  <p><Mixed>{t.textFa}</Mixed></p>
                  {session.hintsAllowed && (session.hints.includes(i)
                    ? <p className="rounded-sm bg-accent-soft px-2 text-sm"><Mixed>{t.hintFa}</Mixed></p>
                    : <Button variant="ghost" size="sm" onClick={() => onSession({ ...session, hints: [...session.hints, i] })}>راهنمایی</Button>)}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setAsking('submit')}>پایان و دیدن نتیجه</Button>
              <Button variant="ghost" onClick={() => setAsking('leave')}>انصراف از آزمون</Button>
            </div>
          </div>
        }
      />
      <Confirm open={asking === 'submit'} onOpenChange={() => setAsking(null)} title="آزمون تمام شد؟" text="بعد از پایان دیگر نمی‌توانی جواب‌ها را عوض کنی." action="بله، نتیجه را ببینم" onConfirm={() => submit(false)} />
      <Confirm open={asking === 'leave'} onOpenChange={() => setAsking(null)} title="انصراف از آزمون؟" text="این آزمون ثبت نمی‌شود و رایانهٔ آن پاک می‌شود." action="بله، انصراف" onConfirm={() => onFinish(null)} />
    </>
  )
}

/** Ticks on its own, so the terminal is not redrawn every second. */
function Clock({ end, onEnd }: { end: number; onEnd: (timedOut: boolean) => void }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((end - Date.now()) / 1000)))
  useEffect(() => {
    const t = setInterval(() => {
      setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
      if (Date.now() >= end) onEnd(true)
    }, 1000)
    return () => clearInterval(t)
  }, [end, onEnd])
  return <p className={cn('inline-flex items-center gap-1 font-bold', left < 60 && 'text-danger')}><Timer aria-hidden className="size-4" /><span className="sr-only">زمان مانده: </span>{clock(left)}</p>
}

function Result({ attempt, onClose, onRetry }: { attempt: ExamAttempt; onClose: () => void; onRetry: () => void }) {
  const { profile } = useLabState()
  const exam = getExam(attempt.examId)
  // The paper is rebuilt from its seed, so old results can show questions and answers too.
  const paper = useMemo(() => (exam ? buildPaper(exam, attempt.seed) : null), [exam, attempt.seed])
  const score = percent(attempt)
  const report = () => ({
    app: 'ny-linux-lab', type: 'exam-report', note: 'خودارزیابی محلی؛ نتیجهٔ رسمی نیست.', student: profile.name, exam: exam?.titleFa, date: new Date(attempt.at).toISOString(), percent: score,
    score: attempt.score, total: attempt.total, seconds: attempt.seconds, timedOut: attempt.timedOut, hintsUsed: attempt.hintsUsed,
    tasks: attempt.tasks.map((t) => ({ title: t.titleFa, question: paper?.tasks.find((p) => p.id === t.id)?.textFa, points: t.points, earned: t.earned })),
  })
  const text = () => {
    const r = report()
    return [`کارنامهٔ آزمایشگاه لینوکس — ${r.exam}`, `نام: ${r.student}`, `تاریخ: ${formatPersianDate(attempt.at)}`, `نتیجه: ${r.score} از ${r.total} (${r.percent}٪)`, `زمان: ${Math.floor(r.seconds / 60)} دقیقه و ${r.seconds % 60} ثانیه${r.timedOut ? ' (زمان تمام شد)' : ''}`, `راهنمایی: ${r.hintsUsed}`, '', ...r.tasks.map((t, i) => `${i + 1}. ${t.title}: ${t.earned} از ${t.points}`), '', r.note].join('\n')
  }
  return (
    <div className="space-y-5 leading-8" data-testid="exam-result">
      <div className="card p-5">
        <h2 className="text-xl font-extrabold">کارنامه: {exam?.titleFa}</h2>
        <p className="text-3xl font-extrabold text-primary">{fa(score)}٪ <span className="text-base font-normal text-muted">({fa(attempt.score)} از {fa(attempt.total)} نمره)</span></p>
        <p className="text-sm text-muted">زمان: {clock(attempt.seconds)}{attempt.timedOut && ' (زمان تمام شد)'} · راهنمایی: {fa(attempt.hintsUsed)} · {formatPersianDate(attempt.at)}</p>
        <p className="text-sm">{score >= 80 ? 'عالی! این مهارت‌ها را خوب یاد گرفته‌ای.' : score >= 50 ? 'خوب بود. سؤال‌هایی که نمرهٔ کامل نگرفته‌اند را دوباره تمرین کن.' : 'نگران نباش؛ درس‌های مربوط را مرور کن و دوباره امتحان بده.'} این نتیجه فقط خودارزیابی است.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={onRetry}>آزمون دوباره با سؤال‌های تازه</Button>
          <Button variant="secondary" onClick={() => download('linux-lab-exam.txt', text(), 'text/plain')}><Download aria-hidden />کارنامهٔ متنی</Button>
          <Button variant="secondary" onClick={() => download('linux-lab-exam.json', JSON.stringify(report(), null, 2), 'application/json')}><Download aria-hidden />کارنامهٔ JSON</Button>
          <Button variant="ghost" onClick={onClose}>بازگشت</Button>
        </div>
      </div>
      <ol className="space-y-3">
        {attempt.tasks.map((t, i) => {
          const task = paper?.tasks.find((p) => p.id === t.id)
          return (
            <li key={t.id} className="card p-4">
              <h3 className="font-bold">{fa(i + 1)}. {t.titleFa}: {fa(t.earned)} از {fa(t.points)}</h3>
              {task && (
                <>
                  <p className="text-sm"><Mixed>{task.textFa}</Mixed></p>
                  <ul className="text-sm">
                    {task.objectives.map((o, k) => (
                      <li key={k} className={cn('flex items-center gap-1.5', t.met[k] ? 'text-success' : 'text-danger')}>
                        {t.met[k] ? <CircleCheck role="img" aria-label="درست" className="size-4 shrink-0" /> : <CircleX role="img" aria-label="نادرست" className="size-4 shrink-0" />}<span><Mixed>{o.textFa}</Mixed></span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-sm text-muted">یک جواب درست: <Mixed>{task.answerFa}</Mixed></p>
                </>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
