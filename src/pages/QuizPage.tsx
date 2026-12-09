import { Info } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getCourse, getQuiz, getLesson, pick } from '@/content'
import { useLearning } from '@/features/learning-progress/store'
import { QuizRunner } from '@/features/quizzes/QuizRunner'
import { gradeLabel } from '@/lib/labels'
import { formatPersianDate, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'

export default function QuizPage() {
  const { quiz: id } = useParams()
  const quiz = id ? getQuiz(id) : undefined
  const [started, setStarted] = useState(false)
  const { progress } = useLearning()
  useVisit('quiz', quiz?.id)
  usePageMeta(quiz?.title, quiz?.description)
  if (!quiz) return <NotFoundPage what="آزمون" />
  const attempts = progress.quizAttempts.filter((a) => a.quizId === quiz.id).slice(-5).reverse()
  const lessons = pick(quiz.lessons, getLesson)

  return (
    <>
      <PageHeader
        title={quiz.title}
        description={quiz.description}
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'آزمون‌ها', to: routes.quizzes() }, { label: quiz.title }]}
      >
        <div className="mt-3">
          <MetaLine items={[gradeLabel(quiz.grade), getCourse(quiz.course)?.title, `${toPersianDigits(quiz.questions.length)} سؤال`, quiz.timeLimitMinutes && `زمان: ${toPersianDigits(quiz.timeLimitMinutes)} دقیقه`]} />
        </div>
      </PageHeader>
      <div className="container-page py-10">
        {started ? (
          <QuizRunner quiz={quiz} />
        ) : (
          <div className="max-w-3xl space-y-8">
            <div className="flex gap-3 rounded-md border-s-4 border-accent bg-accent-soft p-4 leading-8">
              <Info aria-hidden className="mt-1.5 size-5 shrink-0 text-accent-ink" />
              <p>
                این آزمون فقط برای <strong>تمرین و خودسنجی</strong> است، نه امتحان رسمی. سؤال‌ها و پاسخ‌ها داخل مرورگر بارگذاری می‌شوند و کسی که بخواهد می‌تواند آن‌ها را ببیند؛ پس هدف، یادگیری خودت است نه نمره گرفتن.
              </p>
            </div>
            <Button size="lg" onClick={() => setStarted(true)}>شروع آزمون</Button>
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
