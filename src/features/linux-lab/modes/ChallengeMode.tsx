import { CircleCheck, PartyPopper, Trophy } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { buildMachine } from '../curriculum/build'
import { challenges, environments } from '../curriculum/challenges'
import { getModule, modules } from '../curriculum/modules'
import type { ChallengeDefinition } from '../curriculum/types'
import { Hints } from '../components/Hints'
import { Objectives } from '../components/Objectives'
import { Mixed } from '../components/RichText'
import { useMachine } from '../components/useTerminal'
import { Workbench } from '../components/Workbench'
import { challengeXp, isChallengeDone } from '../storage/stats'
import { lab, useLabState } from '../storage/store'
import type { TerminalController } from '../terminal/controller'
import { Back, Damaged, difficultyFa, fa, Loading, to } from './shared'
import { useChecklist } from './useChecklist'

export function ChallengeList() {
  const { progress } = useLabState()
  const [params, setParams] = useSearchParams()
  const module = params.get('module') ?? ''
  const difficulty = params.get('level') ?? ''
  const set = (key: string, value: string) =>
    setParams((p) => {
      if (value) p.set(key, value)
      else p.delete(key)
      return p
    }, { replace: true })
  const list = challenges.filter((c) => (!module || c.moduleId === module) && (!difficulty || c.difficulty === difficulty))
  return (
    <div className="space-y-4">
      <p className="text-muted">هر چالش یک رایانهٔ جدا دارد. راه رسیدن به جواب آزاد است؛ فقط نتیجه بررسی می‌شود.</p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="فصل" className="field !w-auto max-w-full" value={module} onChange={(e) => set('module', e.target.value)}>
          <option value="">همهٔ فصل‌ها</option>
          {modules.map((m) => <option key={m.id} value={m.id}>{fa(m.number)}. {m.titleFa}</option>)}
        </select>
        <select aria-label="سختی" className="field !w-auto" value={difficulty} onChange={(e) => set('level', e.target.value)}>
          <option value="">همهٔ سختی‌ها</option>
          {Object.entries(difficultyFa).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <p role="status" className="self-center text-sm text-muted">{fa(list.filter((c) => isChallengeDone(progress, c.id)).length)} از {fa(list.length)} حل شده</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => (
          <li key={c.id} className="card relative p-4 hover:border-primary">
            <h3 className="font-extrabold">
              <Link to={to('challenge', { id: c.id })} className="text-ink after:absolute after:inset-0">{c.titleFa}</Link>
              {isChallengeDone(progress, c.id) && <CircleCheck role="img" aria-label="حل شده" className="ms-1 inline size-5 text-success" />}
            </h3>
            <p className="text-sm text-muted">{difficultyFa[c.difficulty]} · {getModule(c.moduleId)!.titleFa} · {fa(c.rewards.xp)} امتیاز</p>
            <p className="mt-1 line-clamp-2 text-sm"><Mixed>{c.scenarioFa}</Mixed></p>
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-muted">با این فیلترها چالشی نیست.</p>}
    </div>
  )
}

export function ChallengeView({ challenge }: { challenge: ChallengeDefinition }) {
  const build = useCallback(() => buildMachine(environments[challenge.initialEnvironmentId]), [challenge])
  const machine = useMachine(`challenge:${challenge.id}`, build)
  if (!machine.lab) return <Loading />
  const { term, damaged } = machine.lab
  return (
    <Workbench
      term={term}
      last={machine.last}
      onDismiss={machine.dismiss}
      assist
      guideLabel="چالش"
      notice={damaged ? <Damaged /> : null}
      resetText="رایانهٔ همین چالش به حالت اول برمی‌گردد. پیشرفت بقیهٔ درس‌ها و چالش‌ها و امتیازهایت پاک نمی‌شود."
      onReset={() => {
        lab.updateChallenge(challenge.id, { reset: true })
        void machine.reset()
      }}
      guide={<Guide key={`${challenge.id}:${term.machine.bootedAt}`} challenge={challenge} term={term} />}
    />
  )
}

function Guide({ challenge: c, term }: { challenge: ChallengeDefinition; term: TerminalController }) {
  const { progress } = useLabState()
  const state = progress.challenges[c.id]
  const [hints, setHints] = useState(state?.doneAt ? 0 : (state?.hints ?? 0))
  const { met, complete } = useChecklist(term, c.objectives, 0, () => lab.updateChallenge(c.id, { done: true }))
  const [solved, setSolved] = useState(false)
  // Later commands may undo the state; the explanation stays once it was earned here.
  if (complete && !solved) setSolved(true)
  const next = challenges.slice(challenges.indexOf(c) + 1).find((x) => !isChallengeDone(progress, x.id))
  return (
    <div className="space-y-4 leading-8">
      <div>
        <Back mode="challenge">فهرست چالش‌ها</Back>
        <p className="text-sm text-muted">{difficultyFa[c.difficulty]} · {getModule(c.moduleId)!.titleFa} · {fa(c.rewards.xp)} امتیاز</p>
        <h2 className="flex items-center gap-2 text-xl font-extrabold"><Trophy aria-hidden className="size-5 text-accent-ink" />{c.titleFa}{state?.doneAt && <CircleCheck role="img" aria-label="حل شده" className="size-5 text-success" />}</h2>
      </div>
      {solved && (
        <div role="status" className="rounded-md border border-success bg-success-soft p-4" data-testid="challenge-done">
          <p className="flex items-center gap-2 font-extrabold text-success"><PartyPopper aria-hidden className="size-5" />آفرین! چالش حل شد.</p>
          <p className="text-sm"><Mixed>{c.explanationFa}</Mixed></p>
          <p className="text-sm text-muted">امتیاز این چالش: {fa(challengeXp(c.id, state?.hints ?? 0))} (فقط یک بار حساب می‌شود)</p>
          {next && <Button asChild size="sm" className="mt-2 max-w-full"><Link to={to('challenge', { id: next.id })}>چالش بعدی: {next.titleFa}</Link></Button>}
        </div>
      )}
      <p><Mixed>{c.scenarioFa}</Mixed></p>
      <div>
        <h3 className="font-extrabold">کاری که باید انجام دهی</h3>
        <ul className="list-disc ps-6">{c.goalsFa.map((g) => <li key={g}><Mixed>{g}</Mixed></li>)}</ul>
      </div>
      <div>
        <h3 className="font-extrabold">بررسی خودکار</h3>
        <Objectives objectives={c.objectives} met={met} />
      </div>
      <Hints hints={c.hints} shown={hints} warning={state?.doneAt ? undefined : 'با دیدن نمونهٔ کامل، نصف امتیاز را می‌گیری.'} onShow={(n) => { setHints(n); lab.updateChallenge(c.id, { hint: n }) }} />
    </div>
  )
}
