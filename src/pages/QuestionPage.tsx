import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getCourse, getQuestionSet } from '@/content'
import { QuestionView } from '@/features/questions/QuestionView'
import { gradeLabel, termLabels } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { clip } from '@/lib/seo'
import { plainText } from '@/lib/text'

export default function QuestionPage() {
  const { set: setId, question: qId } = useParams()
  const set = setId ? getQuestionSet(setId) : undefined
  const index = set ? set.questions.findIndex((q) => q.id === qId) : -1
  usePageMeta(set && index >= 0 ? `سؤال ${toPersianDigits(index + 1)} — ${set.title}` : undefined, set?.questions[index] ? clip(plainText(set.questions[index].text)) : undefined)
  if (!set || index < 0) return <NotFoundPage what="سؤال" />
  const question = set.questions[index]!
  const prev = set.questions[index - 1]
  const next = set.questions[index + 1]

  return (
    <>
      <PageHeader
        title={`سؤال ${toPersianDigits(index + 1)} از ${toPersianDigits(set.questions.length)}`}
        eyebrow={set.title}
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'بانک سؤالات', to: routes.questions() }, { label: set.title, to: routes.questionSet(set.id) }, { label: `سؤال ${toPersianDigits(index + 1)}` }]}
      >
        <div className="mt-3"><MetaLine items={[gradeLabel(set.grade), getCourse(set.course)?.title, termLabels[set.term]]} /></div>
      </PageHeader>
      <div className="container-page py-6">
        <div className="max-w-3xl">
          <QuestionView question={question} />
          <nav aria-label="سؤال قبلی و بعدی" className="mt-6 flex flex-wrap justify-between gap-3">
            {prev ? <Link to={routes.question(set.id, prev.id)} className="inline-flex min-h-11 items-center gap-1"><ArrowRight aria-hidden className="size-4" />سؤال قبلی</Link> : <span />}
            {next && <Link to={routes.question(set.id, next.id)} className="inline-flex min-h-11 items-center gap-1">سؤال بعدی<ArrowLeft aria-hidden className="size-4" /></Link>}
          </nav>
          <p className="mt-4"><Link to={routes.questionSet(set.id)}>مشاهدهٔ همهٔ سؤال‌های این مجموعه</Link></p>
        </div>
      </div>
    </>
  )
}
