import { ClipboardCheck } from 'lucide-react'
import { FilterBar, FilterSelect } from '@/components/educational/FilterSelect'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { EmptyState } from '@/components/shared/EmptyState'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { content, getCourse, GRADES } from '@/content'
import { useLearning } from '@/features/learning-progress/store'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useFilters } from '@/hooks/useFilters'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function QuizzesPage() {
  usePageMeta('آزمون‌های خودسنجی', 'آزمون‌های چهارگزینه‌ای و درست/نادرست با توضیح پاسخ برای سنجش یادگیری رشتهٔ کامپیوتر')
  const { values, set, clear, active } = useFilters(['grade'] as const)
  const { progress } = useLearning()
  const list = content.quizzes.filter((q) => !values.grade || String(q.grade) === values.grade)
  return (
    <>
      <PageHeader title="آزمون‌های خودسنجی" description="ببین چقدر یاد گرفتی. این آزمون‌ها فقط برای تمرین هستند و نمرهٔ رسمی ندارند." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'آزمون‌ها' }]} />
      <div className="container-page py-10">
        {content.quizzes.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title="هنوز آزمونی اضافه نشده است">آزمون‌های خودسنجی به‌زودی اینجا قرار می‌گیرند.</EmptyState>
        ) : (
          <>
            <FilterBar active={active} onReset={clear}>
              <FilterSelect label="پایه" value={values.grade} onChange={(v) => set('grade', v)} options={GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) }))} />
            </FilterBar>
            <ItemList>
              {list.map((q) => {
                const attempts = progress.quizAttempts.filter((a) => a.quizId === q.id)
                const best = attempts.reduce((m, a) => Math.max(m, a.correct), 0)
                return (
                  <ItemRow
                    key={q.id}
                    to={routes.quiz(q.id)}
                    title={q.title}
                    summary={q.description}
                    meta={<MetaLine items={[gradeLabel(q.grade), getCourse(q.course)?.title, `${toPersianDigits(q.questions.length)} سؤال`, q.timeLimitMinutes && `${toPersianDigits(q.timeLimitMinutes)} دقیقه`, attempts.length > 0 && `بهترین نتیجه: ${toPersianDigits(best)} از ${toPersianDigits(q.questions.length)}`]} />}
                  />
                )
              })}
            </ItemList>
          </>
        )}
      </div>
    </>
  )
}
