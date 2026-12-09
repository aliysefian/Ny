import { ListChecks } from 'lucide-react'
import { FilterBar, FilterSelect } from '@/components/educational/FilterSelect'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { EmptyState } from '@/components/shared/EmptyState'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { content, getCourse, GRADES } from '@/content'
import { useLearning } from '@/features/learning-progress/store'
import { difficultyLabels, exerciseCategoryLabels, gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useFilters } from '@/hooks/useFilters'
import { usePageMeta } from '@/hooks/usePageMeta'

const entries = (obj: Record<string, string>) => Object.entries(obj).map(([value, label]) => ({ value, label }))

export default function ExercisesPage() {
  usePageMeta('تمرین‌های عملی', 'تمرین‌های مرحله‌به‌مرحله برای ویندوز، لینوکس، شبکه، برنامه‌نویسی و طراحی وب')
  const { values, set, clear, active } = useFilters(['category', 'grade', 'difficulty'] as const)
  const { progress } = useLearning()
  const list = content.exercises.filter(
    (e) => (!values.category || e.category === values.category) && (!values.grade || String(e.grade) === values.grade) && (!values.difficulty || e.difficulty === values.difficulty),
  )

  return (
    <>
      <PageHeader title="تمرین‌های عملی" description="با انجام این تمرین‌ها، چیزی که یاد گرفتی رو امتحان کن. مرحله‌هایی را که انجام دادی تیک بزن." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'تمرین‌ها' }]} />
      <div className="container-page py-10">
        {content.exercises.length === 0 ? (
          <EmptyState icon={ListChecks} title="هنوز تمرینی اضافه نشده است">تمرین‌های عملی به‌زودی اینجا قرار می‌گیرند.</EmptyState>
        ) : (
          <>
            <FilterBar active={active} onReset={clear}>
              <FilterSelect label="موضوع" value={values.category} onChange={(v) => set('category', v)} options={entries(exerciseCategoryLabels)} />
              <FilterSelect label="پایه" value={values.grade} onChange={(v) => set('grade', v)} options={GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) }))} />
              <FilterSelect label="سطح دشواری" value={values.difficulty} onChange={(v) => set('difficulty', v)} options={entries(difficultyLabels)} />
            </FilterBar>
            {list.length ? (
              <ItemList>
                {list.map((e) => {
                  const done = progress.exerciseSteps[e.id]?.length ?? 0
                  return (
                    <ItemRow
                      key={e.id}
                      to={routes.exercise(e.id)}
                      title={e.title}
                      summary={e.objective}
                      meta={<MetaLine items={[exerciseCategoryLabels[e.category], gradeLabel(e.grade), getCourse(e.course)?.title, <DifficultyMark key="d" level={e.difficulty} />, <Duration key="t" minutes={e.estimatedMinutes} />]} />}
                      trailing={done > 0 ? <span className="text-sm whitespace-nowrap text-muted"><CompletedMark done={done >= e.steps.length} label="کامل شد" />{done < e.steps.length && `${toPersianDigits(done)} از ${toPersianDigits(e.steps.length)}`}</span> : undefined}
                    />
                  )
                })}
              </ItemList>
            ) : (
              <EmptyState icon={ListChecks} title="تمرینی با این فیلترها پیدا نشد">فیلترها را کم کن یا پاک کن.</EmptyState>
            )}
          </>
        )}
      </div>
    </>
  )
}
