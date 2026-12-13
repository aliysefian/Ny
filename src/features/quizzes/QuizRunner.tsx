import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock, RotateCcw, XCircle, MinusCircle } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { CodeBlock } from '@/components/shared/CodeBlock'
import { Markdown } from '@/components/shared/Markdown'
import { getLesson, pick } from '@/content'
import { learning } from '@/features/learning-progress/store'
import { formatPersianDate, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import type { Quiz, QuizQuestion } from '@/schemas/content'
import { quizModeLabels, type QuizMode } from './modes'
import { encouragement, resultMessage, scoreQuiz, type AnswerValue, type Answers, type QuizScore } from './scoring'

const mmss = (s: number) => `${toPersianDigits(String(Math.floor(s / 60)).padStart(2, '0'))}:${toPersianDigits(String(s % 60).padStart(2, '0'))}`

const optionsOf = (q: QuizQuestion): { value: AnswerValue; label: string }[] =>
  q.type === 'truefalse'
    ? [{ value: true, label: 'درست' }, { value: false, label: 'نادرست' }]
    : (q.options ?? []).map((label, i) => ({ value: i, label }))

const answerLabel = (q: QuizQuestion, a: AnswerValue | undefined) =>
  a === undefined ? 'بدون پاسخ' : optionsOf(q).find((o) => o.value === a)?.label ?? ''

/**
 * Practice mode: each answer is checked immediately and locked; the explanation appears under the question.
 * Exam mode: answers can be changed until submission; optional countdown; review of unanswered questions before finishing.
 */
export function QuizRunner({ quiz, mode = 'exam' }: { quiz: Quiz; mode?: QuizMode }) {
  const practice = mode === 'practice'
  const [phase, setPhase] = useState<'running' | 'result'>('running')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Answers>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [score, setScore] = useState<QuizScore | null>(null)
  const [announce, setAnnounce] = useState('')
  const timeLimit = practice ? null : quiz.timeLimitMinutes ? quiz.timeLimitMinutes * 60 : null
  const [remaining, setRemaining] = useState(timeLimit)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const answersRef = useRef(answers)
  useEffect(() => {
    answersRef.current = answers
  }, [answers])
  const headingRef = useRef<HTMLHeadingElement>(null)

  const submit = useCallback(() => {
    const result = scoreQuiz(quiz, answersRef.current)
    learning.addQuizAttempt({ quizId: quiz.id, at: Date.now(), correct: result.correct, total: result.total, seconds: Math.round((Date.now() - startedAt) / 1000) })
    setScore(result)
    setConfirmOpen(false)
    setPhase('result')
    window.scrollTo(0, 0)
  }, [quiz, startedAt])

  useEffect(() => {
    if (phase !== 'running' || remaining === null) return
    if (remaining <= 0) {
      submit()
      return
    }
    const t = setTimeout(() => {
      const next = remaining - 1
      if ([60, 30, 10].includes(next)) setAnnounce(`${toPersianDigits(next)} ثانیه تا پایان وقت باقی مانده است.`)
      setRemaining(next)
    }, 1000)
    return () => clearTimeout(t)
  }, [phase, remaining, submit])

  useEffect(() => {
    if (phase === 'result') headingRef.current?.focus()
  }, [phase])

  const restart = () => {
    setAnswers({})
    setIndex(0)
    setScore(null)
    setRemaining(timeLimit)
    setStartedAt(Date.now())
    setAnnounce('')
    setPhase('running')
  }

  if (phase === 'result' && score) return <Result quiz={quiz} score={score} mode={mode} onRetry={restart} headingRef={headingRef} />

  const q = quiz.questions[index]!
  const answered = Object.values(answers).filter((a) => a !== undefined).length
  const unansweredIdx = quiz.questions.map((qq, i) => (answers[qq.id] === undefined ? i : -1)).filter((i) => i >= 0)
  const unanswered = unansweredIdx.length
  const current = answers[q.id]
  // In practice mode the question is locked as soon as it has an answer.
  const locked = practice && current !== undefined
  const currentCorrect = locked && current === q.correct
  const isLast = index === quiz.questions.length - 1

  const choose = (value: AnswerValue) => {
    if (locked) return
    setAnswers((a) => ({ ...a, [q.id]: value }))
    if (practice) setAnnounce(value === q.correct ? 'پاسخ درست بود.' : 'پاسخ نادرست بود. توضیح را بخوان.')
  }

  return (
    <div className="prose-width">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-bold" aria-live="polite">
          سؤال {toPersianDigits(index + 1)} از {toPersianDigits(quiz.questions.length)}
          <span className="ms-2 rounded-sm bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary-dark">{quizModeLabels[mode]}</span>
        </p>
        {remaining !== null && (
          <p className={cn('flex items-center gap-1.5 font-mono font-bold', remaining <= 30 && 'text-danger')}>
            <Clock aria-hidden className="size-5" />
            <span className="sr-only">زمان باقی‌مانده:</span>
            <bdi>{mmss(remaining)}</bdi>
          </p>
        )}
      </div>
      <Progress value={(answered / quiz.questions.length) * 100} label={`${toPersianDigits(answered)} سؤال از ${toPersianDigits(quiz.questions.length)} پاسخ داده شده`} className="mb-5" />
      <p className="sr-only" role="status">{announce}</p>

      <nav aria-label="فهرست سؤال‌ها" className="mb-6">
        <ol className="flex flex-wrap gap-2">
          {quiz.questions.map((qq, i) => {
            const a = answers[qq.id]
            const has = a !== undefined
            const state = practice && has ? (a === qq.correct ? 'درست' : 'نادرست') : has ? 'پاسخ داده شده' : 'بدون پاسخ'
            return (
              <li key={qq.id}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`سؤال ${toPersianDigits(i + 1)}، ${state}`}
                  className={cn(
                    'grid size-11 place-items-center rounded-md border-2 text-sm font-bold',
                    i === index ? 'border-primary-dark bg-primary text-primary-fg' : has ? 'border-primary bg-primary-soft text-primary-dark' : 'border-line-strong bg-surface',
                    has && i !== index && 'underline decoration-2 underline-offset-4',
                  )}
                >
                  {toPersianDigits(i + 1)}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <fieldset key={q.id} className="rounded-md border border-line bg-surface p-5">
        <legend className="sr-only">سؤال {toPersianDigits(index + 1)}</legend>
        <div className="mb-4 text-lg leading-9 font-bold"><Markdown inline>{q.text}</Markdown></div>
        {q.code && <div className="mb-4"><CodeBlock code={q.code.text} language={q.code.language} /></div>}
        <div className="space-y-2">
          {optionsOf(q).map((o) => {
            const checked = current === o.value
            const showCorrect = locked && o.value === q.correct
            const showWrong = locked && checked && o.value !== q.correct
            return (
              <label
                key={String(o.value)}
                className={cn(
                  'flex min-h-12 items-center gap-3 rounded-md border-2 px-4 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary',
                  locked ? 'cursor-default' : 'cursor-pointer hover:border-primary',
                  showCorrect ? 'border-success bg-success-soft font-bold' : showWrong ? 'border-danger bg-danger-soft' : checked ? 'border-primary bg-primary-soft font-bold' : 'border-line-strong',
                )}
              >
                <input type="radio" name={q.id} checked={checked} disabled={locked && !checked} onChange={() => choose(o.value)} className="size-5 accent-primary" />
                <span dir="auto" className="[unicode-bidi:plaintext] flex-1">{o.label}</span>
                {showCorrect && (
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-success">
                    <CheckCircle2 aria-hidden className="size-5" />
                    درست
                  </span>
                )}
                {showWrong && (
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-danger">
                    <XCircle aria-hidden className="size-5" />
                    نادرست
                  </span>
                )}
              </label>
            )
          })}
        </div>
        {locked && (
          <div role="status" className={cn('mt-4 rounded-md border-s-4 p-4 leading-8', currentCorrect ? 'border-success bg-success-soft' : 'border-danger bg-danger-soft')}>
            <p className={cn('flex items-center gap-1.5 font-extrabold', currentCorrect ? 'text-success' : 'text-danger')}>
              {currentCorrect ? <CheckCircle2 aria-hidden className="size-5" /> : <XCircle aria-hidden className="size-5" />}
              {currentCorrect ? 'آفرین، درست جواب دادی.' : 'این جواب درست نبود.'}
            </p>
            {!currentCorrect && (
              <p className="mt-1">
                <span className="text-muted">پاسخ درست: </span>
                <strong>{answerLabel(q, q.correct)}</strong>
              </p>
            )}
            <p className="mt-1 text-[0.95rem]">
              <strong>توضیح: </strong>
              <Markdown inline>{q.explanation}</Markdown>
            </p>
          </div>
        )}
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}><ArrowRight aria-hidden />قبلی</Button>
        {!isLast ? (
          <Button variant={practice && locked ? 'primary' : 'secondary'} onClick={() => setIndex((i) => i + 1)}>بعدی<ArrowLeft aria-hidden /></Button>
        ) : <span />}
        {practice ? (
          <Button variant={isLast ? 'primary' : 'secondary'} onClick={submit} className="ms-auto">پایان و دیدن نتیجه</Button>
        ) : (
          <Button onClick={() => setConfirmOpen(true)} className="ms-auto">پایان و دیدن نتیجه</Button>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="inset-x-0 top-[20vh] mx-auto w-[min(28rem,92vw)] rounded-lg p-6">
          <DialogTitle className="text-lg font-extrabold">مطمئنی می‌خواهی تمام کنی؟</DialogTitle>
          <DialogDescription className="mt-2 leading-8 text-muted">
            {unanswered > 0 ? `به ${toPersianDigits(unanswered)} سؤال هنوز جواب نداده‌ای و این سؤال‌ها اشتباه حساب می‌شوند.` : 'به همهٔ سؤال‌ها جواب داده‌ای.'}
          </DialogDescription>
          {unanswered > 0 && (
            <nav aria-label="سؤال‌های بدون پاسخ" className="mt-3">
              <p className="mb-1 text-sm font-bold">برو به سؤال بدون پاسخ:</p>
              <ol className="flex flex-wrap gap-2">
                {unansweredIdx.map((i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        setIndex(i)
                        setConfirmOpen(false)
                      }}
                      aria-label={`رفتن به سؤال ${toPersianDigits(i + 1)}`}
                      className="grid size-10 place-items-center rounded-md border-2 border-line-strong bg-surface text-sm font-bold hover:border-primary"
                    >
                      {toPersianDigits(i + 1)}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={submit}>بله، نتیجه را نشان بده</Button>
            <DialogClose asChild><Button variant="secondary">برگرد به آزمون</Button></DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Result({ quiz, score, mode, onRetry, headingRef }: { quiz: Quiz; score: QuizScore; mode: QuizMode; onRetry: () => void; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const [onlyWrong, setOnlyWrong] = useState(false)
  const [savedAt] = useState(() => Date.now())
  const items = score.items.map((it, i) => ({ ...it, n: i + 1 })).filter((it) => !onlyWrong || !it.isCorrect)
  const reviewLessons = score.correct < score.total ? pick(quiz.lessons, getLesson) : []
  return (
    <div className="prose-width">
      <section aria-labelledby="result-title" className="rounded-md border border-line bg-surface p-6">
        <h2 id="result-title" ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold focus:outline-none">{resultMessage(score)}</h2>
        <p className="mt-1 text-lg font-bold text-primary-dark">{toPersianDigits(score.percent)}٪</p>
        <p className="mt-2 text-muted">{encouragement(score.percent)}</p>
        {score.unanswered > 0 && <p className="mt-1 text-sm text-muted">{toPersianDigits(score.unanswered)} سؤال بدون پاسخ ماند.</p>}
        <p className="mt-1 text-sm text-muted">{quizModeLabels[mode]}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={onRetry}><RotateCcw aria-hidden />دوباره امتحان کن</Button>
          <Button asChild variant="secondary"><Link to={routes.quizzes()}>آزمون‌های دیگر</Link></Button>
        </div>
      </section>

      {reviewLessons.length > 0 && (
        <section aria-labelledby="review-title" className="mt-6 rounded-md border-s-4 border-primary bg-primary-soft p-5">
          <h2 id="review-title" className="flex items-center gap-2 text-lg font-extrabold">
            <BookOpen aria-hidden className="size-5 text-primary" />
            برای مرور
          </h2>
          <p className="mt-1 text-[0.95rem] text-muted">این درس‌نامه‌ها همان چیزهایی را توضیح می‌دهند که در این آزمون آمده بود:</p>
          <ul className="mt-2 space-y-1">
            {reviewLessons.map((l) => (
              <li key={l.id}>
                <Link to={routes.module(l.grade, l.course, l.module, l.id)} className="font-medium">{l.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">مرور پاسخ‌ها</h2>
        {score.correct < score.total && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} className="size-5 accent-primary" />
            فقط سؤال‌های اشتباه یا بدون پاسخ
          </label>
        )}
      </div>
      <ol className="mt-3 space-y-4">
        {items.map(({ question: q, answer, isCorrect, n }) => (
          <li key={q.id} className="rounded-md border border-line bg-surface p-5">
            <p className={cn('mb-2 flex items-center gap-1.5 font-bold', isCorrect ? 'text-success' : 'text-danger')}>
              {isCorrect ? <CheckCircle2 aria-hidden className="size-5" /> : answer === undefined ? <MinusCircle aria-hidden className="size-5" /> : <XCircle aria-hidden className="size-5" />}
              سؤال {toPersianDigits(n)}: {isCorrect ? 'درست' : answer === undefined ? 'بدون پاسخ' : 'نادرست'}
            </p>
            <div className="font-bold"><Markdown inline>{q.text}</Markdown></div>
            {q.code && <div className="mt-2"><CodeBlock code={q.code.text} language={q.code.language} /></div>}
            <dl className="mt-3 space-y-1 text-[0.95rem]">
              <div className="flex gap-2"><dt className="text-muted">پاسخ تو:</dt><dd>{answerLabel(q, answer)}</dd></div>
              {!isCorrect && <div className="flex gap-2"><dt className="text-muted">پاسخ درست:</dt><dd className="font-bold">{answerLabel(q, q.correct)}</dd></div>}
            </dl>
            <p className="mt-3 rounded-md bg-primary-soft p-3 text-[0.95rem] leading-8"><strong>توضیح: </strong><Markdown inline>{q.explanation}</Markdown></p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted">یادآوری: این آزمون فقط برای تمرین و خودسنجی است و امتحان رسمی نیست.</p>
      <p className="sr-only">{quiz.title}</p>
      <p className="mt-1 text-sm text-muted">نتیجه در «یادگیری من» روی همین مرورگر ذخیره شد ({formatPersianDate(savedAt)}).</p>
    </div>
  )
}
