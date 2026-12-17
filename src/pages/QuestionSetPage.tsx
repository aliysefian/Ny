import { Printer } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getCourse, getQuestionSet, moduleTitle, site } from '@/content'
import { QuestionView } from '@/features/questions/QuestionView'
import { gradeLabel, termLabels } from '@/lib/labels'
import { formatNumber, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'

export default function QuestionSetPage() {
  const { set: id } = useParams()
  const set = id ? getQuestionSet(id) : undefined
  const [withAnswers, setWithAnswers] = useState(false)
  useVisit('questionSet', set?.id)
  usePageMeta(set?.title, set?.description ?? (set ? `نمونه سؤال «${set.title}» با ${toPersianDigits(set.questions.length)} سؤال و پاسخ` : undefined))
  if (!set) return <NotFoundPage what="مجموعه سؤال" />

  const course = getCourse(set.course)
  const total = set.questions.reduce((sum, q) => sum + (q.score ?? 0), 0)
  const print = (answers: boolean) => {
    setWithAnswers(answers)
    // wait for the class change to render before the print dialog opens
    setTimeout(() => window.print(), 80)
  }

  return (
    <div className={cn(!withAnswers && 'print-hide-answers')}>
      <div className="no-print">
        <PageHeader
          title={set.title}
          eyebrow={termLabels[set.term]}
          description={set.description}
          crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'بانک سؤالات', to: routes.questions() }, { label: set.title }]}
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => print(false)}>
                <Printer aria-hidden /> چاپ بدون پاسخ
              </Button>
              <Button variant="secondary" size="sm" onClick={() => print(true)}>
                <Printer aria-hidden /> چاپ با پاسخ
              </Button>
            </>
          }
        >
          <div className="mt-3">
            <MetaLine items={[gradeLabel(set.grade), course?.title, course && set.module && moduleTitle(course, set.module), `${toPersianDigits(set.questions.length)} سؤال`, total > 0 && `مجموع نمره: ${formatNumber(total)}`]} />
          </div>
        </PageHeader>
      </div>

      <div className="print-only mb-6 border-b-2 border-black pb-3">
        <p className="text-lg font-bold">{site.title}</p>
        <h1 className="text-2xl font-extrabold">{set.title}</h1>
        <p>{gradeLabel(set.grade)} · {course?.title} · {termLabels[set.term]}{total > 0 && ` · مجموع نمره: ${formatNumber(total)}`}</p>
        <p className="mt-3">نام و نام خانوادگی: ........................................ &nbsp;&nbsp; تاریخ: ................</p>
        {withAnswers && <p className="mt-1 font-bold">پاسخ‌نامه</p>}
      </div>

      <div className="container-page py-8">
        <div className="max-w-3xl divide-y divide-line print:divide-black/30">
          {set.questions.map((q, i) => (
            <QuestionView key={q.id} question={q} number={i + 1} />
          ))}
        </div>
        <p className="no-print mt-6 max-w-3xl text-sm text-muted">برای چاپ از دکمه‌های بالای صفحه استفاده کن. در پنجرهٔ چاپ می‌توانی گزینهٔ «ذخیره به‌صورت PDF» را هم انتخاب کنی.</p>
      </div>
    </div>
  )
}
