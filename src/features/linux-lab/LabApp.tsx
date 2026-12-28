import { BookOpen, ChartColumn, ClipboardCheck, GraduationCap, SquareTerminal, Trophy, X, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { cn } from '@/lib/utils'
import { Avatar } from './components/Avatar'
import { CommandReference } from './components/CommandReference'
import { getChallenge } from './curriculum/challenges'
import { getLesson } from './curriculum/lessons'
import './linux-lab.css'
import { ChallengeList, ChallengeView } from './modes/ChallengeMode'
import { ExamMode } from './modes/ExamMode'
import { LearnHome } from './modes/LearnHome'
import { LessonView } from './modes/LessonView'
import { PracticeMode } from './modes/PracticeMode'
import { ProgressMode } from './modes/ProgressMode'
import { fa, to, type LabMode } from './modes/shared'
import { level, xp } from './storage/stats'
import { lab, useLabState } from './storage/store'

const MODES: [LabMode, string, LucideIcon][] = [
  ['learn', 'یادگیری', GraduationCap],
  ['practice', 'تمرین آزاد', SquareTerminal],
  ['challenge', 'چالش‌ها', Trophy],
  ['exam', 'آزمون', ClipboardCheck],
  ['reference', 'مرجع دستورات', BookOpen],
  ['progress', 'پیشرفت من', ChartColumn],
]

/** Counts time only while the page is visible and the student did something in the last minute. */
function useActiveTime() {
  useEffect(() => {
    let last = 0
    const touch = () => (last = Date.now())
    const events = ['keydown', 'pointerdown'] as const
    events.forEach((e) => window.addEventListener(e, touch))
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - last < 60_000) lab.addActiveTime(15)
    }, 15_000)
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch))
      clearInterval(timer)
    }
  }, [])
}

export default function LabApp() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { profile, progress, settings } = useLabState()
  const top = useRef<HTMLDivElement>(null)
  useActiveTime()

  const wanted = params.get('mode')
  const mode = MODES.find(([m]) => m === wanted)?.[0] ?? 'learn'
  const lesson = mode === 'learn' ? getLesson(params.get('lesson')) : undefined
  const challenge = mode === 'challenge' ? getChallenge(params.get('id')) : undefined
  const place = `${mode}:${lesson?.id ?? challenge?.id ?? ''}`

  // Moving inside the lab keeps the page, so bring the new content into view and move focus to it.
  const before = useRef(place)
  useEffect(() => {
    if (before.current === place) return
    before.current = place
    top.current?.scrollIntoView({ block: 'start' })
    top.current?.focus({ preventScroll: true })
  }, [place])

  // Commands travel in the navigation state, not in the address, so a link can never prepare a command.
  const state = location.state as { insert?: unknown } | null
  const insert = typeof state?.insert === 'string' ? state.insert.slice(0, 500) : null
  const inserted = useCallback(() => void navigate(to('practice'), { replace: true, state: null }), [navigate])

  return (
    <div ref={top} tabIndex={-1} className="scroll-mt-20 space-y-4 focus:outline-none" data-testid="linux-lab">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="بخش‌های آزمایشگاه" className="flex min-w-0 flex-1 flex-wrap gap-1 max-sm:grid max-sm:basis-full max-sm:grid-cols-3">
          {MODES.map(([m, label, Icon]) => (
            <Link key={m} to={to(m)} aria-current={m === mode ? 'page' : undefined} className={cn('inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-bold no-underline max-sm:justify-center max-sm:gap-1 max-sm:px-1 max-sm:text-xs', m === mode ? 'bg-primary text-primary-fg hover:text-primary-fg' : 'text-ink hover:bg-primary-soft')}>
              <Icon aria-hidden className="size-4" />{label}
            </Link>
          ))}
        </nav>
        <Link to={to('progress')} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm text-ink no-underline">
          <Avatar id={profile.avatar} className="size-5 text-primary" /><span className="truncate font-bold">{profile.name}</span><span className="whitespace-nowrap text-muted">سطح {fa(level(xp(progress)).level)}</span>
        </Link>
      </div>
      {!settings.noticeSeen && (
        <div className="flex items-start gap-2 rounded-md border border-accent bg-accent-soft p-3 text-sm leading-7">
          <p className="flex-1"><strong>این یک رایانهٔ مجازی است.</strong> هیچ دستوری روی رایانهٔ واقعی تو اجرا نمی‌شود و به اینترنت وصل نیست. رمزها فرضی‌اند (رمز کاربر student همان <code>student</code> است)؛ <strong>هیچ‌وقت رمز واقعی خودت را این‌جا ننویس.</strong></p>
          <button type="button" aria-label="فهمیدم، بستن" className="grid size-9 shrink-0 place-items-center rounded-sm hover:bg-surface" onClick={() => lab.setSettings({ noticeSeen: true })}><X aria-hidden className="size-4" /></button>
        </div>
      )}
      {mode === 'learn' && (lesson ? <LessonView key={lesson.id} lesson={lesson} /> : <LearnHome />)}
      {mode === 'practice' && <PracticeMode insert={insert} onInserted={inserted} />}
      {mode === 'challenge' && (challenge ? <ChallengeView key={challenge.id} challenge={challenge} /> : <ChallengeList />)}
      {mode === 'exam' && <ExamMode />}
      {mode === 'reference' && (
        <CommandReference
          selected={params.get('cmd')}
          onSelect={(cmd) => void navigate(to('reference', cmd ? { cmd } : {}), { replace: true, preventScrollReset: true })}
          onTry={(cmd) => void navigate(to('practice'), { state: { insert: cmd } })}
        />
      )}
      {mode === 'progress' && <ProgressMode />}
    </div>
  )
}
