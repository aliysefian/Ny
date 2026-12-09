import { Eye, EyeOff } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { CodeBlock } from '@/components/shared/CodeBlock'
import { Markdown } from '@/components/shared/Markdown'
import { DifficultyMark } from '@/components/shared/Meta'
import { getLesson, pick } from '@/content'
import { questionTypeLabels } from '@/lib/labels'
import { formatNumber, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { asset, cn } from '@/lib/utils'
import type { Question } from '@/schemas/content'

const OPTION_MARKS = ['الف', 'ب', 'ج', 'د', 'ه', 'و']

export function QuestionView({ question, number, title, startRevealed = false }: { question: Question; number?: number; title?: React.ReactNode; startRevealed?: boolean }) {
  const [revealed, setRevealed] = useState(startRevealed)
  const answerId = useId()
  const lessons = pick(question.lessons, getLesson)

  const correctText =
    question.type === 'mcq' && typeof question.correct === 'number'
      ? `${OPTION_MARKS[question.correct]}) ${question.options?.[question.correct] ?? ''}`
      : question.type === 'truefalse'
        ? question.correct
          ? 'درست'
          : 'نادرست'
        : undefined

  return (
    <article className="print-break-avoid py-6" aria-label={number ? `سؤال ${toPersianDigits(number)}` : undefined}>
      <div className="flex items-start gap-3">
        {number !== undefined && (
          <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-sm bg-primary-soft text-sm font-extrabold text-primary-dark print:border print:bg-white">
            {toPersianDigits(number)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {title && <h2 className="mb-1 text-lg font-extrabold">{title}</h2>}
          <div className="text-[1.0625rem] leading-9 font-medium">
            <Markdown inline>{question.text}</Markdown>
          </div>
          {question.code && <div className="mt-3"><CodeBlock code={question.code.text} language={question.code.language} /></div>}
          {question.image && (
            <figure className="mt-3">
              <img src={asset(question.image.src)} alt={question.image.alt} loading="lazy" className="max-h-80 rounded-md border border-line" />
            </figure>
          )}
          {question.type === 'mcq' && question.options && (
            <ol className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2" aria-label="گزینه‌ها">
              {question.options.map((o, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-muted">{OPTION_MARKS[i]})</span>
                  <span dir="auto" className={cn('[unicode-bidi:plaintext]')}>{o}</span>
                </li>
              ))}
            </ol>
          )}
          {question.type === 'truefalse' && <p className="mt-2 text-muted">درست ☐ &nbsp; نادرست ☐</p>}
          <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm text-muted">
            <span>{questionTypeLabels[question.type]}</span>
            <span aria-hidden>·</span>
            <DifficultyMark level={question.difficulty} />
            {question.score !== undefined && (
              <>
                <span aria-hidden>·</span>
                <span>نمرهٔ پیشنهادی: {formatNumber(question.score)}</span>
              </>
            )}
          </p>

          <div className="no-print mt-3">
            <Button variant="secondary" size="sm" aria-expanded={revealed} aria-controls={answerId} onClick={() => setRevealed((r) => !r)}>
              {revealed ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              {revealed ? 'پنهان کردن پاسخ' : 'نمایش پاسخ'}
            </Button>
          </div>
          <div id={answerId} className={cn('print-answer mt-3 rounded-md border-s-4 border-primary bg-primary-soft p-4 print:border print:bg-white', !revealed && 'answer-collapsed')}>
            <p className="mb-1 font-extrabold">پاسخ</p>
            {correctText && <p className="font-bold">{correctText}</p>}
            {question.answer && <Markdown>{question.answer}</Markdown>}
            {question.explanation && (
              <div className="mt-2 text-[0.95rem] leading-8 text-muted print:text-black">
                <strong className="text-ink">توضیح: </strong>
                <Markdown inline>{question.explanation}</Markdown>
              </div>
            )}
            {lessons.length > 0 && (
              <p className="no-print mt-2 text-sm">
                مرور درس:{' '}
                {lessons.map((l, i) => (
                  <span key={l.id}>
                    {i > 0 && '، '}
                    <Link to={routes.module(l.grade, l.course, l.module, l.id)}>{l.title}</Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
