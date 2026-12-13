import { FileQuestion, Search } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { FilterBar, FilterSelect, type FilterChip } from '@/components/educational/FilterSelect'
import { ItemList, ItemRow } from '@/components/educational/ItemRow'
import { Section } from '@/components/educational/Section'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/EmptyState'
import { Highlight } from '@/components/shared/Highlight'
import { MetaLine, DifficultyMark } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { plainText } from '@/lib/text'
import { content, getCourse, GRADES } from '@/content'
import { applyQuestionFilters, questionFilterKeys } from '@/features/questions/filter'
import { difficultyLabels, gradeLabel, questionTypeLabels, termLabels } from '@/lib/labels'
import { formatNumber, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useFilters } from '@/hooks/useFilters'
import { usePageMeta } from '@/hooks/usePageMeta'

const PAGE = 20
const entries = (obj: Record<string, string>) => Object.entries(obj).map(([value, label]) => ({ value, label }))

export default function QuestionsPage() {
  usePageMeta('بانک سؤالات', 'نمونه سؤال‌های امتحانی و تمرینی هر پایه و پودمان')
  const { values, set, clear, active } = useFilters(questionFilterKeys)
  const [shown, setShown] = useState(PAGE)
  const searchId = useId()
  const answeredId = useId()
  const course = getCourse(values.course)
  const courses = content.courses.filter((c) => !values.grade || String(c.grade) === values.grade)

  const { sets, questions } = useMemo(
    () => applyQuestionFilters(content.questionSets, values),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [values.grade, values.course, values.module, values.type, values.difficulty, values.term, values.answered, values.q],
  )

  const update = (key: (typeof questionFilterKeys)[number], value: string, reset?: (typeof questionFilterKeys)[number][]) => {
    set(key, value, reset)
    setShown(PAGE)
  }

  const chips: FilterChip[] = [
    values.q && { key: 'q', label: 'جست‌وجو', value: values.q, onRemove: () => update('q', '') },
    values.grade && { key: 'grade', label: 'پایه', value: gradeLabel(Number(values.grade)), onRemove: () => update('grade', '', ['course', 'module']) },
    values.course && course && { key: 'course', label: 'درس', value: course.title, onRemove: () => update('course', '', ['module']) },
    values.module && { key: 'module', label: 'پودمان', value: toPersianDigits(values.module), onRemove: () => update('module', '') },
    values.type && { key: 'type', label: 'نوع سؤال', value: questionTypeLabels[values.type as keyof typeof questionTypeLabels] ?? values.type, onRemove: () => update('type', '') },
    values.difficulty && { key: 'difficulty', label: 'سطح', value: difficultyLabels[values.difficulty as keyof typeof difficultyLabels] ?? values.difficulty, onRemove: () => update('difficulty', '') },
    values.term && { key: 'term', label: 'نوبت', value: termLabels[values.term as keyof typeof termLabels] ?? values.term, onRemove: () => update('term', '') },
    values.answered && { key: 'answered', label: 'پاسخ‌نامه', value: 'دارد', onRemove: () => update('answered', '') },
  ].filter((c): c is FilterChip => Boolean(c))

  return (
    <>
      <PageHeader title="بانک سؤالات" description="نمونه سؤال‌های هر درس را ببین، جواب بده و بعد پاسخ را باز کن. هر مجموعه را می‌توانی چاپ هم بکنی." crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'بانک سؤالات' }]} />
      <div className="container-page py-10">
        {content.questionSets.length === 0 ? (
          <EmptyState icon={FileQuestion} title="هنوز سؤالی اضافه نشده است">نمونه سؤال‌ها به‌زودی اینجا قرار می‌گیرند.</EmptyState>
        ) : (
          <>
            <FilterBar
              active={active}
              activeCount={chips.length}
              chips={chips}
              onReset={() => {
                clear()
                setShown(PAGE)
              }}
              search={
                <div>
                  <label htmlFor={searchId} className="mb-1 block text-sm font-bold">
                    جست‌وجو در متن سؤال‌ها
                  </label>
                  <div className="relative">
                    <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-muted" />
                    <input
                      id={searchId}
                      type="search"
                      className="field ps-10"
                      placeholder="مثلاً: ماسک، تگ، مبنای ۲"
                      value={values.q}
                      onChange={(e) => update('q', e.target.value)}
                      autoComplete="off"
                    />
                  </div>
                </div>
              }
              extra={
                <label htmlFor={answeredId} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">
                  <input id={answeredId} type="checkbox" className="size-5 accent-primary" checked={Boolean(values.answered)} onChange={(e) => update('answered', e.target.checked ? '1' : '')} />
                  فقط سؤال‌های دارای پاسخ‌نامه
                </label>
              }
            >
              <FilterSelect label="پایهٔ تحصیلی" value={values.grade} onChange={(v) => update('grade', v, ['course', 'module'])} options={GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) }))} />
              <FilterSelect label="درس" value={values.course} onChange={(v) => update('course', v, ['module'])} options={courses.map((c) => ({ value: c.id, label: c.title }))} />
              <FilterSelect label="پودمان" value={values.module} disabled={!course} onChange={(v) => update('module', v)} options={(course?.modules ?? []).map((m) => ({ value: String(m.number), label: `پودمان ${toPersianDigits(m.number)}` }))} />
              <FilterSelect label="نوع سؤال" value={values.type} onChange={(v) => update('type', v)} options={entries(questionTypeLabels)} />
              <FilterSelect label="سطح دشواری" value={values.difficulty} onChange={(v) => update('difficulty', v)} options={entries(difficultyLabels)} />
              <FilterSelect label="نوبت امتحانی" value={values.term} onChange={(v) => update('term', v)} options={entries(termLabels)} />
            </FilterBar>

            <p role="status" className="mb-8 text-sm text-muted">
              {questions.length ? (
                <>
                  <strong className="text-ink">{toPersianDigits(questions.length)} سؤال</strong> در <strong className="text-ink">{toPersianDigits(sets.length)} مجموعه</strong>
                  {active && ' با این فیلترها'}
                </>
              ) : (
                'سؤالی با این فیلترها پیدا نشد.'
              )}
            </p>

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
                          title={
                            <span className="font-medium">
                              <Highlight text={plainText(q.text).slice(0, 140)} query={values.q} />
                            </span>
                          }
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
