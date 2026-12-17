import { ClipboardList, Info, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getCourse, getQuiz, getLesson, pick } from '@/content'
import { useLearning } from '@/features/learning-progress/store'
import { QuizRunner } from '@/features/quizzes/QuizRunner'
import { parseQuizMode, quizModeDescriptions, quizModeLabels, type QuizMode } from '@/features/quizzes/modes'
import { gradeLabel } from '@/lib/labels'
import { formatPersianDate, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { JsonLd } from '@/components/shared/JsonLd'
import { learningResourceLd } from '@/lib/jsonld'

const modeIcons = { practice: Sparkles, exam: ClipboardList } as const

export default function QuizPage() {
  const { quiz: id } = useParams()
  const [params, setParams] = useSearchParams()
  const quiz = id ? getQuiz(id) : undefined
  const mode = parseQuizMode(params.get('mode'))
  const [started, setStarted] = useState(false)
  const { progress } = useLearning()
  useVisit('quiz', quiz?.id)
  usePageMeta(quiz?.title, quiz?.description ?? (quiz ? `آزمون خودسنجی «${quiz.title}» با ${toPersianDigits(quiz.questions.length)} سؤال و توضیح پاسخ هر سؤال` : undefined))
  if (!quiz) return <NotFoundPage what="آزمون" />
  const attempts = progress.quizAttempts.filter((a) => a.quizId === quiz.id).slice(-5).reverse()
  const lessons = pick(quiz.lessons, getLesson)

  const chooseMode = (m: QuizMode) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('mode', m)
        return next
      },
      { replace: true },
    )

  return (
    <>
      <JsonLd
        data={learningResourceLd({
          path: routes.quiz(quiz.id),
          name: quiz.title,
          description: quiz.description ?? quiz.title,
          kind: 'آزمون خودسنجی',
          grade: quiz.grade,
        })}
      />
      <PageHeader
        title={quiz.title}
        description={quiz.description}
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'آزمون‌ها', to: routes.quizzes() }, { label: quiz.title }]}
      >
        <div className="mt-3">
          <MetaLine items={[gradeLabel(quiz.grade), getCourse(quiz.course)?.title, `${toPersianDigits(quiz.questions.length)} سؤال`, quiz.timeLimitMinutes && `زمان (حالت آزمونی): ${toPersianDigits(quiz.timeLimitMinutes)} دقیقه`]} />
        </div>
      </PageHeader>
      <div className="container-page py-10">
        {started ? (
          <QuizRunner quiz={quiz} mode={mode} />
        ) : (
          <div className="prose-width space-y-8">
            <div className="flex gap-3 rounded-md border-s-4 border-accent bg-accent-soft p-4 leading-8">
              <Info aria-hidden className="mt-1.5 size-5 shrink-0 text-accent-ink" />
              <p>
                این آزمون فقط برای <strong>تمرین و خودسنجی</strong> است، نه امتحان رسمی. سؤال‌ها و پاسخ‌ها داخل مرورگر بارگذاری می‌شوند و کسی که بخواهد می‌تواند آن‌ها را ببیند؛ پس هدف، یادگیری خودت است نه نمره گرفتن.
              </p>
            </div>

            <fieldset>
              <legend className="mb-3 text-lg font-extrabold">چطور می‌خواهی آزمون بدهی؟</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['practice', 'exam'] as QuizMode[]).map((m) => {
                  const Icon = modeIcons[m]
                  const checked = mode === m
                  return (
                    <label
                      key={m}
                      className={cn(
                        'flex cursor-pointer gap-3 rounded-md border-2 p-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary',
                        checked ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface hover:border-primary',
                      )}
                    >
                      <input type="radio" name="quiz-mode" value={m} checked={checked} onChange={() => chooseMode(m)} className="mt-1.5 size-5 shrink-0 accent-primary" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-extrabold">
                          <Icon aria-hidden className="size-5 text-primary" />
                          {quizModeLabels[m]}
                        </span>
                        <span className="mt-1 block text-[0.95rem] leading-7 text-muted">{quizModeDescriptions[m]}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <Button size="lg" onClick={() => setStarted(true)}>
              شروع آزمون
            </Button>

            {lessons.length > 0 && (
              <section aria-labelledby="review">
                <h2 id="review" className="mb-2 text-lg font-extrabold">قبل از شروع مرور کن</h2>
                <ul className="space-y-1">{lessons.map((l) => <li key={l.id}><Link to={routes.module(l.grade, l.course, l.module, l.id)}>{l.title}</Link></li>)}</ul>
              </section>
            )}
            {attempts.length > 0 && (
              <section aria-labelledby="history">
                <h2 id="history" className="mb-2 text-lg font-extrabold">تلاش‌های قبلی تو</h2>
                <ul className="divide-y divide-line border-y border-line">
                  {attempts.map((a) => (
                    <li key={a.at} className="flex justify-between gap-3 py-2.5">
                      <span>{formatPersianDate(a.at)}</span>
                      <span className="font-bold">{toPersianDigits(a.correct)} از {toPersianDigits(a.total)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  )
}
