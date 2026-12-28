import { ArrowLeft, Circle, CircleCheck, CirclePlay } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Progress } from '@/components/ui/progress'
import { formatMinutes } from '@/lib/persian'
import { challenges } from '../curriculum/challenges'
import { getLesson, lessonsOf } from '../curriculum/lessons'
import { modules } from '../curriculum/modules'
import { textbook } from '../curriculum/textbook'
import { isChallengeDone, isLessonDone, modulePercent, nextLesson } from '../storage/stats'
import { useLabState } from '../storage/store'
import { fa, to } from './shared'

export function LearnHome() {
  const { progress } = useLabState()
  const next = nextLesson(progress)
  const started = Object.keys(progress.lessons).length > 0
  return (
    <div className="space-y-8">
      <section aria-labelledby="lab-next" className="card flex flex-wrap items-center gap-4 border-primary p-5">
        <CirclePlay aria-hidden className="size-10 shrink-0 text-primary" strokeWidth={1.5} />
        <div className="min-w-52 flex-1">
          <h2 id="lab-next" className="font-extrabold">{next ? (started ? 'درس پیشنهادی بعدی' : 'از این‌جا شروع کن') : 'همهٔ درس‌ها را تمام کردی!'}</h2>
          <p className="text-muted">{next ? `${next.titleFa} · ${formatMinutes(next.minutes)}` : 'حالا خودت را با آزمون نهایی بسنج.'}</p>
        </div>
        <Button asChild><Link to={next ? to('learn', { lesson: next.id }) : to('exam')}>{next ? (started ? 'ادامه' : 'شروع درس اول') : 'آزمون نهایی'}<ArrowLeft aria-hidden /></Link></Button>
      </section>

      <section aria-labelledby="lab-modules">
        <h2 id="lab-modules" className="section-label mb-4">فصل‌ها</h2>
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((m) => {
            const percent = modulePercent(progress, m.id)
            const tasks = challenges.filter((c) => c.moduleId === m.id)
            return (
              <li key={m.id} className="card flex flex-col p-4">
                <h3 className="font-extrabold">{fa(m.number)}. {m.titleFa}</h3>
                <p className="text-sm text-muted">{m.goalFa}</p>
                <div className="my-3 flex items-center gap-2 text-xs text-muted"><Progress value={percent} label={`پیشرفت فصل ${m.titleFa}`} /><span className="whitespace-nowrap">{fa(percent)}٪</span></div>
                <ul className="space-y-0.5">
                  {lessonsOf(m.id).map((l) => {
                    const done = isLessonDone(progress, l.id)
                    const Icon = done ? CircleCheck : Circle
                    return (
                      <li key={l.id}>
                        <Link to={to('learn', { lesson: l.id })} className="flex min-h-9 items-center gap-2 text-sm font-medium">
                          <Icon aria-hidden className={done ? 'size-4 shrink-0 text-success' : 'size-4 shrink-0 text-muted'} />
                          <span>{l.titleFa}{done && <span className="sr-only"> (کامل شده)</span>}</span>
                          {l.kind === 'extra' && <span className="ms-auto text-xs font-normal text-muted">تکمیلی</span>}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                {tasks.length > 0 && <p className="mt-auto pt-3 text-sm"><Link to={to('challenge', { module: m.id })}>چالش‌ها: {fa(tasks.filter((c) => isChallengeDone(progress, c.id)).length)} از {fa(tasks.length)}</Link></p>}
              </li>
            )
          })}
        </ol>
      </section>

      <Collapsible className="card p-4">
        <CollapsibleTrigger className="min-h-11 w-full text-start font-extrabold">دستورهای کتاب درسی ({fa(textbook.length)} مورد) و جای آموزش هرکدام</CollapsibleTrigger>
        <CollapsibleContent>
          <ol className="mt-2 grid gap-x-8 divide-y divide-line sm:grid-cols-2">
            {textbook.map((t) => (
              <li key={t.command} className="py-2 text-sm">
                <Link to={to('learn', { lesson: t.lessonId })}><code className="font-bold">{t.command}</code></Link> — {t.fa} <span className="text-muted">({getLesson(t.lessonId)!.titleFa})</span>
              </li>
            ))}
          </ol>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
