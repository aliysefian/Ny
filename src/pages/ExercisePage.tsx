import { RotateCcw } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Progress } from '@/components/ui/progress'
import { Markdown } from '@/components/shared/Markdown'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { SaveButton } from '@/components/shared/SaveButton'
import { getCourse, getExercise, getLesson, pick } from '@/content'
import { learning, useLearning } from '@/features/learning-progress/store'
import { exerciseCategoryLabels, gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { JsonLd } from '@/components/shared/JsonLd'
import { learningResourceLd } from '@/lib/jsonld'

function Block({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="border-t border-line pt-5">
      <h2 id={id} className="mb-2 flex items-baseline gap-2 text-lg font-extrabold">
        <span aria-hidden className="text-primary">{toPersianDigits(n)}.</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-1 ps-5 marker:text-primary">
    {items.map((i) => (
      <li key={i}><Markdown inline>{i}</Markdown></li>
    ))}
  </ul>
)

function Reveal({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button variant="secondary" size="sm" className="data-[state=open]:bg-primary-soft">{label}</Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 rounded-md border-s-4 border-primary bg-primary-soft p-4">{children}</CollapsibleContent>
    </Collapsible>
  )
}

export default function ExercisePage() {
  const { exercise: id } = useParams()
  const ex = id ? getExercise(id) : undefined
  const { progress } = useLearning()
  useVisit('exercise', ex?.id)
  usePageMeta(ex?.title, ex?.objective)
  if (!ex) return <NotFoundPage what="تمرین" />

  const doneSteps = progress.exerciseSteps[ex.id] ?? []
  const percent = Math.round((doneSteps.length / ex.steps.length) * 100)
  const lessons = pick(ex.lessons, getLesson)

  return (
    <>
      <JsonLd
        data={learningResourceLd({
          path: routes.exercise(ex.id),
          name: ex.title,
          description: ex.objective,
          kind: 'تمرین عملی',
          grade: ex.grade,
          minutes: ex.estimatedMinutes,
          updated: ex.updated,
          course: getCourse(ex.course) && { title: getCourse(ex.course)!.title, path: routes.course(ex.grade, ex.course) },
        })}
      />
      <PageHeader
        title={ex.title}
        eyebrow={exerciseCategoryLabels[ex.category]}
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'تمرین‌ها', to: routes.exercises() }, { label: ex.title }]}
        actions={<SaveButton kind="savedExercises" id={ex.id} label={ex.title} />}
      >
        <div className="mt-3">
          <MetaLine items={[gradeLabel(ex.grade), getCourse(ex.course)?.title, <DifficultyMark key="d" level={ex.difficulty} />, <Duration key="t" minutes={ex.estimatedMinutes} />]} />
        </div>
      </PageHeader>
      <div className="container-page py-10">
        <div className="max-w-3xl space-y-6">
          <Block n={1} title="هدف آموزشی"><p>{ex.objective}</p></Block>
          {ex.prerequisites.length > 0 && <Block n={2} title="پیش‌نیازها"><Bullets items={ex.prerequisites} /></Block>}
          {ex.tools.length > 0 && <Block n={3} title="ابزارهای مورد نیاز"><Bullets items={ex.tools} /></Block>}

          <Block n={4} title="مراحل انجام تمرین">
            <div className="mb-3 flex items-center gap-3">
              <Progress value={percent} label="پیشرفت تمرین" className="max-w-xs" />
              <span className="text-sm text-muted" role="status">{toPersianDigits(doneSteps.length)} از {toPersianDigits(ex.steps.length)} مرحله</span>
              {doneSteps.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => learning.resetExercise(ex.id)}><RotateCcw aria-hidden />از اول</Button>
              )}
            </div>
            <ol className="space-y-1" aria-label="مراحل">
              {ex.steps.map((step, i) => {
                const checked = doneSteps.includes(i)
                const cid = `${ex.id}-step-${i}`
                return (
                  <li key={i} className="flex items-start gap-3 rounded-md px-1 py-1.5">
                    <Checkbox id={cid} checked={checked} onCheckedChange={(v) => learning.setExerciseStep(ex.id, i, v === true)} className="mt-1.5" />
                    <label htmlFor={cid} className={cn('flex-1 cursor-pointer leading-8', checked && 'text-muted line-through decoration-1')}>
                      <span className="me-2 font-bold text-primary-dark no-underline">{toPersianDigits(i + 1)}.</span>
                      <Markdown inline>{step}</Markdown>
                    </label>
                  </li>
                )
              })}
            </ol>
          </Block>

          <Block n={5} title="خروجی مورد انتظار"><p>{ex.expectedOutput}</p></Block>
          <Block n={6} title="معیار ارزیابی"><Bullets items={ex.criteria} /></Block>
          {ex.notes.length > 0 && <Block n={7} title="نکات مهم"><Bullets items={ex.notes} /></Block>}
          {ex.body && (
            <Block n={8} title="راهنمای حل">
              <Reveal label="نمایش راهنما"><Markdown>{ex.body}</Markdown></Reveal>
            </Block>
          )}
          {ex.sampleAnswer && (
            <Block n={9} title="پاسخ نمونه">
              <p className="mb-2 text-sm text-muted">اول خودت تلاش کن، بعد پاسخ را ببین.</p>
              <Reveal label="نمایش پاسخ نمونه"><Markdown>{ex.sampleAnswer}</Markdown></Reveal>
            </Block>
          )}
          {lessons.length > 0 && (
            <Block n={10} title="درس‌نامه‌های مرتبط">
              <ul className="space-y-1">
                {lessons.map((l) => (
                  <li key={l.id}><Link to={routes.module(l.grade, l.course, l.module, l.id)}>{l.title}</Link></li>
                ))}
              </ul>
            </Block>
          )}
        </div>
      </div>
    </>
  )
}
