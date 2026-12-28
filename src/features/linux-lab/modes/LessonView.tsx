import { ArrowLeft, CircleCheck, PartyPopper, RotateCcw } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { formatMinutes } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { buildMachine } from '../curriculum/build'
import { lessons } from '../curriculum/lessons'
import { getModule } from '../curriculum/modules'
import type { Lesson } from '../curriculum/types'
import { runSteps } from '../engine/driver'
import { DemoPlayer } from '../components/DemoPlayer'
import { Hints } from '../components/Hints'
import { Objectives } from '../components/Objectives'
import { Mixed, RichText } from '../components/RichText'
import { useMachine } from '../components/useTerminal'
import { Workbench } from '../components/Workbench'
import { lab, useLabState } from '../storage/store'
import type { TerminalController } from '../terminal/controller'
import { Back, Damaged, fa, Loading, to } from './shared'
import { useChecklist } from './useChecklist'

export function LessonView({ lesson }: { lesson: Lesson }) {
  const build = useCallback(() => {
    const m = buildMachine(lesson.environment)
    // The stored computer is gone but the first tasks were done: redo them so the next task finds its files.
    const { task = 0, doneAt } = lab.get().progress.lessons[lesson.id] ?? {}
    if (!doneAt) for (const t of lesson.tasks.slice(0, task)) runSteps(m, t.solution)
    return m
  }, [lesson])
  const machine = useMachine(`lesson:${lesson.id}`, build)
  if (!machine.lab) return <Loading />
  const { term, damaged } = machine.lab
  return (
    <Workbench
      key={lesson.id}
      term={term}
      last={machine.last}
      onDismiss={machine.dismiss}
      assist
      visual={lesson.visual}
      notice={damaged ? <Damaged /> : null}
      resetText="فایل‌ها و دستورهای این درس پاک می‌شوند و تمرین‌هایش از اول شروع می‌شود. پیشرفت درس‌های دیگر و امتیازهایت باقی می‌ماند."
      onReset={() => {
        // Before rebuilding, so that no earlier task is replayed.
        lab.setLessonTask(lesson.id, 0, lesson.tasks.length)
        void machine.reset()
      }}
      guide={<Guide key={`${lesson.id}:${term.machine.bootedAt}`} lesson={lesson} term={term} />}
    />
  )
}

function Guide({ lesson, term }: { lesson: Lesson; term: TerminalController }) {
  const { progress } = useLabState()
  const state = progress.lessons[lesson.id]
  const task = Math.min(state?.task ?? 0, lesson.tasks.length)
  const [part, setPart] = useState<'read' | 'do'>(task > 0 ? 'do' : 'read')
  const module = getModule(lesson.moduleId)!
  const next = lessons[lessons.indexOf(lesson) + 1]
  const heading = 'mt-5 mb-1 font-extrabold'
  const insert = (cmd: string) => term.insert(cmd)

  return (
    <div className="leading-8">
      <Back mode="learn">فهرست درس‌ها</Back>
      <p className="text-sm text-muted">فصل {fa(module.number)}: {module.titleFa} · {formatMinutes(lesson.minutes)} · {lesson.kind === 'core' ? 'کتاب درسی' : 'تکمیلی'}</p>
      <h2 className="text-xl font-extrabold">{lesson.titleFa} {state?.doneAt && <CircleCheck role="img" aria-label="کامل شده" className="inline size-5 text-success" />}</h2>
      <div role="group" aria-label="بخش‌های درس" className="sticky -top-4 z-10 -mx-4 mt-2 flex gap-1 border-b border-line bg-surface px-4 py-2">
        {([['read', 'آموزش'], ['do', `تمرین (${fa(task)} از ${fa(lesson.tasks.length)})`]] as const).map(([p, label]) => (
          <button key={p} type="button" aria-pressed={part === p} className={cn('min-h-10 rounded-sm px-4 text-sm font-bold', part === p ? 'bg-primary text-primary-fg' : 'hover:bg-primary-soft')} onClick={() => setPart(p)}>{label}</button>
        ))}
      </div>

      {part === 'read' ? (
        <>
          <p className="mt-3 rounded-md bg-primary-soft px-3 py-2"><strong>هدف: </strong><Mixed>{lesson.objectiveFa}</Mixed></p>
          {lesson.concept.map((p, i) => <p key={i} className="mt-3"><RichText>{p}</RichText></p>)}
          <h3 className={heading}>ساختار دستور</h3>
          <ul className="space-y-2">{lesson.syntax.map((s) => <li key={s.code}><pre tabIndex={0} className="code-block !py-2">{s.code}</pre><p className="text-sm text-muted"><Mixed>{s.fa}</Mixed></p></li>)}</ul>
          <h3 className={heading}>نمونه‌ها</h3>
          <ul className="space-y-2">
            {lesson.examples.map((e) => (
              <li key={e.cmd} className="text-sm">
                <button type="button" className="ltr max-w-full rounded-sm bg-code-bg px-2 py-1 text-start break-all text-code-ink hover:underline" aria-label={`نوشتن ${e.cmd} در ترمینال`} onClick={() => insert(e.cmd)}>{e.cmd}</button>
                <p><Mixed>{e.fa}</Mixed></p>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted">با زدن هر نمونه، متن آن در ترمینال نوشته می‌شود؛ اجرای آن با Enter با خودت است.</p>
          <h3 className={heading}>نمایش گام‌به‌گام</h3>
          <DemoPlayer lesson={lesson} />
          {!!lesson.mistakes?.length && (
            <>
              <h3 className={heading}>اشتباه‌های رایج</h3>
              <ul className="space-y-1 text-sm">{lesson.mistakes.map((m) => <li key={m.wrong}><code className="text-danger">{m.wrong}</code> <Mixed>{m.fa}</Mixed></li>)}</ul>
            </>
          )}
          <Button className="mt-6" onClick={() => setPart('do')}>برویم سراغ تمرین<ArrowLeft aria-hidden /></Button>
        </>
      ) : (
        <ol className="mt-3 space-y-4">
          {lesson.tasks.map((t, i) => (
            <li key={i} className={cn('rounded-md border p-3', i === task ? 'border-primary' : 'border-line', i > task && 'text-muted')} aria-current={i === task ? 'step' : undefined}>
              <p className="font-bold">{i < task && <CircleCheck role="img" aria-label="انجام شد" className="me-1 inline size-5 text-success" />}{fa(i + 1)}. <Mixed>{t.textFa}</Mixed></p>
              {i < task && <p className="text-sm text-success"><Mixed>{t.successFa}</Mixed></p>}
              {i === task && <ActiveTask key={i} lesson={lesson} index={i} term={term} />}
            </li>
          ))}
        </ol>
      )}

      {part === 'do' && task === lesson.tasks.length && (
        <div role="status" className="mt-4 rounded-md border border-success bg-success-soft p-4" data-testid="lesson-done">
          <p className="flex items-center gap-2 font-extrabold text-success"><PartyPopper aria-hidden className="size-5" />درس کامل شد!</p>
          <p className="text-sm">همهٔ تمرین‌ها را خودت در ترمینال انجام دادی.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {next ? <Button asChild><Link to={to('learn', { lesson: next.id })}>درس بعدی: {next.titleFa}</Link></Button> : <Button asChild><Link to={to('exam')}>برو به آزمون</Link></Button>}
            <Button asChild variant="secondary"><Link to={to('challenge', { module: lesson.moduleId })}>چالش‌های این فصل</Link></Button>
          </div>
          <p className="mt-2 text-xs text-muted"><RotateCcw aria-hidden className="inline size-3.5" /> برای تمرین دوباره، دکمهٔ «شروع دوباره» بالای ترمینال را بزن.</p>
        </div>
      )}
    </div>
  )
}

function ActiveTask({ lesson, index, term }: { lesson: Lesson; index: number; term: TerminalController }) {
  const task = lesson.tasks[index]!
  // Only what happens from now on counts as evidence for this task.
  const [since] = useState(() => term.machine.log.at(-1)?.seq ?? 0)
  const [hints, setHints] = useState(0)
  const { met } = useChecklist(term, task.objectives, since, () => lab.setLessonTask(lesson.id, index + 1, lesson.tasks.length))
  return (
    <div className="mt-2 space-y-3">
      <Objectives objectives={task.objectives} met={met} />
      <Hints hints={task.hints} shown={hints} onShow={(n) => { setHints(n); lab.countHint() }} />
    </div>
  )
}
