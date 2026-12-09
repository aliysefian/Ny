import { FileQuestion } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FilterBar, FilterSelect } from '@/components/educational/FilterSelect'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { Section } from '@/components/educational/Section'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/EmptyState'
import { MetaLine, DifficultyMark } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { plainText } from '@/lib/text'
import { content, flatQuestions, getCourse, GRADES } from '@/content'
import { difficultyLabels, gradeLabel, questionTypeLabels, termLabels } from '@/lib/labels'
import { formatNumber, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useFilters } from '@/hooks/useFilters'
import { usePageMeta } from '@/hooks/usePageMeta'

const PAGE = 20
const entries = (obj: Record<string, string>) => Object.entries(obj).map(([value, label]) => ({ value, label }))

export default function QuestionsPage() {
  usePageMeta('بانک سؤالات', 'نمونه سؤال‌های امتحانی و تمرینی هر پایه و پودمان')
  const { values, set, clear, active } = useFilters(['grade', 'course', 'module', 'type', 'difficulty', 'term'] as const)
  const [shown, setShown] = useState(PAGE)
  const course = getCourse(values.course)
  const courses = content.courses.filter((c) => !values.grade || String(c.grade) === values.grade)

  const matchesQuestion = (q: { type: string; difficulty: string }) =>
    (!values.type || q.type === values.type) && (!values.difficulty || q.difficulty === values.difficulty)
  const sets = useMemo(
    () =>
      content.questionSets.filter(
        (s) =>
          (!values.grade || String(s.grade) === values.grade) &&
          (!values.course || s.course === values.course) &&
          (!values.module || String(s.module) === values.module) &&
          (!values.term || s.term === values.term) &&
          s.questions.some(matchesQuestion),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [values.grade, values.course, values.module, values.term, values.type, values.difficulty],
  )
  const questions = useMemo(
    () => flatQuestions().filter(({ set: s, question: q }) => sets.includes(s) && matchesQuestion(q)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sets, values.type, values.difficulty],
  )

  return (
    <>
      <PageHeader title="بانک سؤالات" description="نمونه سؤال‌های هر درس را ببین، جواب بده و بعد پاسخ را باز کن. هر مجموعه را می‌توانی چاپ هم بکنی." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'بانک سؤالات' }]} />
      <div className="container-page py-10">
        {content.questionSets.length === 0 ? (
          <EmptyState icon={FileQuestion} title="هنوز سؤالی اضافه نشده است">نمونه سؤال‌ها به‌زودی اینجا قرار می‌گیرند.</EmptyState>
        ) : (
          <>
            <FilterBar active={active} onReset={() => { clear(); setShown(PAGE) }}>
              <FilterSelect label="پایهٔ تحصیلی" value={values.grade} onChange={(v) => { set('grade', v, ['course', 'module']); setShown(PAGE) }} options={GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) }))} />
              <FilterSelect label="درس" value={values.course} onChange={(v) => { set('course', v, ['module']); setShown(PAGE) }} options={courses.map((c) => ({ value: c.id, label: c.title }))} />
              <FilterSelect label="پودمان" value={values.module} disabled={!course} onChange={(v) => { set('module', v); setShown(PAGE) }} options={(course?.modules ?? []).map((m) => ({ value: String(m.number), label: `پودمان ${toPersianDigits(m.number)}` }))} />
              <FilterSelect label="نوع سؤال" value={values.type} onChange={(v) => { set('type', v); setShown(PAGE) }} options={entries(questionTypeLabels)} />
              <FilterSelect label="سطح دشواری" value={values.difficulty} onChange={(v) => { set('difficulty', v); setShown(PAGE) }} options={entries(difficultyLabels)} />
              <FilterSelect label="نوبت امتحانی" value={values.term} onChange={(v) => { set('term', v); setShown(PAGE) }} options={entries(termLabels)} />
            </FilterBar>

            <div className="space-y-12">
              <Section title={`مجموعه سؤال‌ها (${toPersianDigits(sets.length)})`} id="sets">
                {sets.length ? (
                  <ItemList>
                    {sets.map((s) => (
                      <ItemRow key={s.id} to={routes.questionSet(s.id)} title={s.title} summary={s.description} meta={<MetaLine items={[gradeLabel(s.grade), getCourse(s.course)?.title, termLabels[s.term], `${toPersianDigits(s.questions.length)} سؤال`]} />} />
                    ))}
                  </ItemList>
                ) : (
                  <EmptyState icon={FileQuestion} title="مجموعه‌ای با این فیلترها پیدا نشد">فیلترها را کم کن یا پاک کن.</EmptyState>
                )}
              </Section>

              <Section title={`سؤال‌ها (${toPersianDigits(questions.length)})`} id="questions">
                {questions.length ? (
                  <>
                    <ItemList>
                      {questions.slice(0, shown).map(({ set: s, question: q }) => (
                        <ItemRow
                          key={`${s.id}/${q.id}`}
                          to={routes.question(s.id, q.id)}
                          title={<span className="font-medium">{plainText(q.text).slice(0, 140)}</span>}
                          meta={<MetaLine items={[s.title, questionTypeLabels[q.type], <DifficultyMark key="d" level={q.difficulty} />, q.score !== undefined && `نمره: ${formatNumber(q.score)}`]} />}
                        />
                      ))}
                    </ItemList>
                    {questions.length > shown && (
                      <Button variant="secondary" className="mt-4" onClick={() => setShown((n) => n + PAGE)}>
                        نمایش سؤال‌های بیشتر
                      </Button>
                    )}
                  </>
                ) : (
                  <EmptyState icon={FileQuestion} title="سؤالی با این فیلترها پیدا نشد">فیلترها را کم کن یا پاک کن.</EmptyState>
                )}
              </Section>
            </div>
          </>
        )}
      </div>
    </>
  )
}
