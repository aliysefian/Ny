import { ArrowDown, ArrowLeft, Eye, EyeOff, FileText, Folder, Shield, UserRound } from 'lucide-react'
import { Fragment, useState } from 'react'
import { toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'
import type { VisualKind } from '../curriculum/types'
import { baseName, joinPath, normalizePath } from '../engine/fs'
import { modeString, octal, typeChar } from '../engine/perms'
import type { ExecRecord } from '../engine/types'
import { collate } from '../engine/util'
import type { TerminalController } from '../terminal/controller'
import { useTerminal } from './useTerminal'

interface Props {
  term: TerminalController
  record: ExecRecord | null
  /** What to show when the last command has no picture of its own. */
  fallback?: VisualKind
}

/** Which picture fits what just happened. */
function kindOf(r: ExecRecord | null, fallback: VisualKind): VisualKind {
  if (!r) return fallback
  if (r.pipelines.length) return 'pipeline'
  if (r.redirects.length) return 'redirect'
  if (r.before.user !== r.after.user || r.before.depth !== r.after.depth) return 'users'
  if (r.events.some((e) => e.type === 'chmod')) return 'permissions'
  if (r.events.some((e) => e.type === 'copy')) return 'copy'
  if (r.events.some((e) => e.type === 'move')) return 'move'
  if (r.commands.at(-1)?.name === 'ls' && fallback === 'hidden') return 'hidden'
  if (r.before.cwd !== r.after.cwd || r.events.some((e) => e.nodeType === 'directory')) return 'filesystem'
  return fallback
}

/** Pictures of the real state of the virtual computer and of the last command; nothing here is staged. */
export function VisualExplainer({ term, record, fallback = 'filesystem' }: Props) {
  useTerminal(term)
  const kind = kindOf(record, fallback)
  const View = { filesystem: Tree, hidden: Hidden, copy: Transfer, move: Transfer, permissions: Permissions, users: Users, pipeline: Pipeline, redirect: Redirect }[kind]
  return (
    <div data-testid="visual" data-kind={kind} className="space-y-2 text-sm">
      <View key={kind === 'copy' || kind === 'move' || kind === 'pipeline' ? record?.seq : kind} term={term} record={record} />
    </div>
  )
}
type View = Omit<Props, 'fallback'>
const Title = ({ children }: { children: string }) => <p className="font-bold">{children}</p>
const Path = ({ children }: { children: string }) => <bdi dir="ltr" className="font-mono break-all">{children}</bdi>

/** The way from the root to the current directory, with its neighbours. */
function Tree({ term, record }: View) {
  const { fs, session } = term.machine
  const parts = session.cwd.split('/').filter(Boolean)
  const created = new Set(record?.events.filter((e) => e.type === 'create').map((e) => e.path))
  const { cred } = term.machine.access()
  const level = (path: string, rest: string[]) => {
    const node = fs.peek(path)
    if (node?.type !== 'directory') return null
    const readable = cred.uid === 0 || fs.childrenOf(node).length === 0 || canList(term, path)
    const children = readable ? fs.childrenOf(node).filter((c) => !c.name.startsWith('.')).sort((a, b) => collate(a.name, b.name)) : []
    const shown = rest.length ? children.filter((c) => c.name === rest[0]) : children.slice(0, 14)
    return (
      <ul className="ms-3 border-s-2 border-line ps-2">
        {rest.length > 0 && children.length > shown.length && <li className="text-xs text-muted">… {toPersianDigits(children.length - shown.length)} مورد دیگر</li>}
        {shown.map((c) => {
          const p = joinPath(path, c.name)
          const here = p === session.cwd
          const Icon = c.type === 'directory' ? Folder : FileText
          return (
            <li key={c.id}>
              <span className={cn('inline-flex items-center gap-1 rounded-sm px-1', here && 'bg-primary font-bold text-primary-fg', created.has(p) && 'lab-flash outline-2 outline-dashed outline-success')}>
                <Icon aria-hidden className="size-3.5 shrink-0" />
                <Path>{c.name}</Path>
                {here && <span className="text-xs">← مسیر جاری</span>}
                {created.has(p) && <span className="text-xs font-bold">تازه</span>}
              </span>
              {rest.length > 0 && level(p, rest.slice(1))}
            </li>
          )
        })}
        {!rest.length && children.length > 14 && <li className="text-xs text-muted">… {toPersianDigits(children.length - 14)} مورد دیگر</li>}
        {!rest.length && !children.length && <li className="text-xs text-muted">{readable ? 'این پوشه خالی است.' : 'اجازهٔ دیدن محتوا را نداری.'}</li>}
      </ul>
    )
  }
  return (
    <>
      <Title>جای تو در درخت پوشه‌ها</Title>
      <div>
        <span className={cn('inline-flex items-center gap-1 rounded-sm px-1', session.cwd === '/' && 'bg-primary font-bold text-primary-fg')}><Folder aria-hidden className="size-3.5" /><Path>/</Path> ریشه{session.cwd === '/' && <span className="text-xs">← مسیر جاری</span>}</span>
        {level('/', parts)}
      </div>
    </>
  )
}
function canList(term: TerminalController, path: string) {
  const { fs } = term.machine
  try {
    fs.list(fs.stat(path, term.machine.access()), term.machine.access())
    return true
  } catch {
    return false
  }
}

/** All names of the directory, with those the last ls left out crossed off. */
function Hidden({ term, record }: View) {
  const { fs, session } = term.machine
  const ls = record?.commands.findLast((c) => c.name === 'ls')
  const all = ls?.argv.some((a) => a === '--all' || a === '--almost-all' || /^-[A-Za-z]*[aA]/.test(a)) ?? false
  const target = ls?.argv.slice(1).find((a) => !a.startsWith('-'))
  const path = normalizePath(target?.replace(/^~/, session.env.HOME ?? '') ?? '.', ls?.cwd ?? session.cwd)
  const node = fs.peek(path)
  const names = node?.type === 'directory' && canList(term, path) ? fs.childrenOf(node).map((c) => c.name).sort(collate) : []
  return (
    <>
      <Title>{all ? 'با ls -a همهٔ نام‌ها دیده می‌شوند' : 'ls معمولی نام‌های نقطه‌دار را نشان نمی‌دهد'}</Title>
      <ul className="flex flex-wrap gap-1.5">
        {names.map((n) => {
          const dot = n.startsWith('.')
          const visible = !dot || all
          return (
            <li key={n} className={cn('inline-flex items-center gap-1 rounded-sm border px-1.5', visible ? 'border-line bg-surface' : 'border-dashed border-line-strong text-muted', dot && all && 'border-accent bg-accent-soft text-accent-ink')}>
              {visible ? <Eye aria-hidden className="size-3.5" /> : <EyeOff aria-hidden className="size-3.5" />}
              <Path>{n}</Path>
              <span className="sr-only">{visible ? 'دیده می‌شود' : 'پنهان مانده'}</span>
            </li>
          )
        })}
      </ul>
      {!names.length && <p className="text-muted">این پوشه خالی است.</p>}
    </>
  )
}

function Transfer({ record }: View) {
  const events = record?.events.filter((e) => e.type === 'copy' || e.type === 'move') ?? []
  if (!events.length) return <p className="text-muted">با cp یا mv یک فایل را کپی یا جابه‌جا کن تا مبدأ و مقصد را ببینی.</p>
  return (
    <>
      <Title>{events[0]!.type === 'copy' ? 'کپی: نسخهٔ اصلی سر جایش می‌ماند' : 'جابه‌جایی: چیزی در مبدأ نمی‌ماند'}</Title>
      <ul className="space-y-2">
        {events.slice(0, 6).map((e, i) => {
          const Icon = e.nodeType === 'directory' ? Folder : FileText
          const gone = e.type === 'move'
          return (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <span className={cn('inline-flex items-center gap-1 rounded-sm border px-2 py-1', gone ? 'border-dashed border-line-strong text-muted line-through' : 'border-line bg-surface')}><Icon aria-hidden className="size-4" /><Path>{e.from ?? ''}</Path></span>
              <ArrowLeft aria-hidden className="size-4" />
              <span className="sr-only">به</span>
              <span className="lab-travel inline-flex items-center gap-1 rounded-sm border border-success bg-success-soft px-2 py-1"><Icon aria-hidden className="size-4" /><Path>{e.path}</Path></span>
            </li>
          )
        })}
      </ul>
      {events.length > 6 && <p className="text-xs text-muted">و {toPersianDigits(events.length - 6)} مورد دیگر</p>}
    </>
  )
}

const WHO = ['مالک', 'گروه', 'دیگران']
/** The nine permission bits of one file and how they add up to three digits. */
function Permissions({ term, record }: View) {
  const { fs, session } = term.machine
  const [picked, setPicked] = useState<string | null>(null)
  const event = record?.events.findLast((e) => e.type === 'chmod')
  const cwd = fs.peek(session.cwd)
  const files = cwd?.type === 'directory' && canList(term, session.cwd) ? fs.childrenOf(cwd).map((c) => joinPath(session.cwd, c.name)).sort(collate) : []
  const path = [event?.path, picked, files.find((f) => fs.peek(f)?.type === 'file'), files[0]].find((p) => p && fs.peek(p))
  const node = path ? fs.peek(path) : null
  if (!path || !node) return <p className="text-muted">در این پوشه فایلی نیست. یکی بساز تا دسترسی‌هایش را ببینی.</p>
  const digits = [6, 3, 0].map((s) => (node.permissions >> s) & 7)
  const before = event && event.path === path && event.before !== undefined && event.before !== event.after ? event.before : null
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Title>دسترسی‌های</Title>
        {event?.path === path ? <Path>{baseName(path)}</Path> : (
          <select aria-label="انتخاب فایل" dir="ltr" className="min-h-9 rounded-sm border border-line-strong bg-surface px-2 font-mono" value={path} onChange={(e) => setPicked(e.target.value)}>
            {files.map((f) => <option key={f} value={f}>{baseName(f)}</option>)}
          </select>
        )}
        <span className="ltr">{typeChar(node.type)}{modeString(node.permissions)}</span>
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="جدول دسترسی">
        <table className="w-full max-w-md border-collapse text-center">
          <thead>
            <tr>{['', 'خواندن r = ۴', 'نوشتن w = ۲', 'اجرا x = ۱', 'جمع'].map((h, i) => <th key={i} scope="col" className="border border-line p-1 text-xs">{h}</th>)}</tr>
          </thead>
          <tbody>
            {WHO.map((w, i) => (
              <tr key={w}>
                <th scope="row" className="border border-line p-1">{w} <span className="text-xs font-normal text-muted">{i === 0 ? node.owner : i === 1 ? node.group : ''}</span></th>
                {[4, 2, 1].map((bit) => {
                  const on = (digits[i]! & bit) !== 0
                  const was = before === null ? on : ((before >> (6 - i * 3)) & bit) !== 0
                  return <td key={bit} className={cn('border border-line p-1 font-mono', on ? 'bg-success-soft text-success' : 'text-muted', on !== was && 'lab-flash outline-2 -outline-offset-2 outline-accent')}>{on ? '✓' : '–'}</td>
                })}
                <td className="border border-line p-1" dir="ltr">{[4, 2, 1].map((b) => (digits[i]! & b ? b : 0)).join('+')} = <strong>{digits[i]}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>عدد دسترسی: <strong className="ltr">{octal(node.permissions)}</strong>{before !== null && <> (پیش از این <bdi className="font-mono">{octal(before)}</bdi>)</>}</p>
    </>
  )
}

/** The stack of open shells: whoever is on top receives the commands. */
function Users({ term }: View) {
  const { sessions } = term.machine
  return (
    <>
      <Title>نشست‌های باز؛ دستورها به آخرین نشست می‌رسند</Title>
      <ol className="flex flex-wrap items-center gap-2">
        {sessions.map((s, i) => {
          const root = s.user === 'root'
          const Icon = root ? Shield : UserRound
          return (
            <Fragment key={i}>
              {i > 0 && <li aria-hidden><ArrowLeft className="size-4" /></li>}
              <li className={cn('rounded-sm border px-3 py-1', i === sessions.length - 1 ? 'lab-travel border-primary bg-primary-soft font-bold' : 'border-line text-muted', root && i === sessions.length - 1 && 'border-danger bg-danger-soft text-danger')}>
                <Icon aria-hidden className="me-1 inline size-4" /><Path>{s.user}</Path> <span className="text-xs font-normal">{s.kind === 'login' ? 'ورود اصلی' : s.kind === 'su' ? 'با su' : s.kind === 'sudo' ? 'با sudo' : 'پوستهٔ تازه'}</span>
              </li>
            </Fragment>
          )
        })}
      </ol>
      <p className="text-muted">{sessions.length > 1 ? 'دستور exit آخرین نشست را می‌بندد و به نشست قبلی برمی‌گردی.' : 'با su یا sudo -i یک نشست تازه روی این نشست باز می‌شود.'}</p>
    </>
  )
}

/** Every stage with the text that really flowed out of it. */
function Pipeline({ record }: View) {
  const stages = record?.pipelines[0]?.map((i) => record.commands[i]).filter((c) => c !== undefined) ?? []
  const [at, setAt] = useState(0)
  if (!stages.length) return <p className="text-muted">دو دستور را با | به هم وصل کن تا مسیر داده را ببینی.</p>
  const current = stages[Math.min(at, stages.length - 1)]!
  return (
    <>
      <Title>خط لوله: خروجی هر دستور، ورودی دستور بعدی است</Title>
      <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
        {stages.map((s, i) => (
          <Fragment key={i}>
            {i > 0 && <span aria-hidden className="font-mono text-lg font-bold text-primary">|</span>}
            <button type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={cn('min-h-9 rounded-sm border px-2 font-mono', i === at ? 'border-primary bg-primary-soft font-bold' : 'border-line bg-surface')}>{s.raw.trim()}</button>
          </Fragment>
        ))}
      </div>
      <p className="text-muted">{at === stages.length - 1 ? 'خروجی نهایی این دستور:' : 'متنی که این دستور به دستور بعدی داد:'} ({toPersianDigits(current.stdout ? current.stdout.replace(/\n$/, '').split('\n').length : 0)} خط)</p>
      <pre tabIndex={0} aria-label="خروجی مرحله" className="max-h-40 overflow-auto rounded-sm border border-line bg-bg p-2 text-xs">{current.stdout || '(بدون خروجی)'}</pre>
    </>
  )
}

function Redirect({ term, record }: View) {
  const target = record?.redirects.at(-1)
  if (!target) return <p className="text-muted">با &gt; خروجی یک دستور را در فایل بنویس تا مسیر آن را ببینی.</p>
  const node = term.machine.fs.peek(target.path)
  return (
    <>
      <Title>{target.append ? 'خروجی به انتهای فایل اضافه شد' : 'خروجی به‌جای صفحه در فایل نوشته شد'}</Title>
      <div className="space-y-1">
        <p className="ltr rounded-sm border border-line bg-surface px-2 py-1">{record!.line}</p>
        <ArrowDown aria-hidden className="mx-auto size-5 text-primary" />
        <p className="flex items-center gap-1"><FileText aria-hidden className="size-4" /><Path>{target.path}</Path></p>
        <pre tabIndex={0} aria-label="محتوای فایل" className="lab-flash max-h-32 overflow-auto rounded-sm border border-line bg-bg p-2 text-xs">{node?.type === 'file' ? node.content?.slice(0, 3000) || '(خالی)' : '(این فایل دیگر وجود ندارد)'}</pre>
      </div>
      {!target.append && <p className="text-muted">علامت &gt; محتوای قبلی فایل را پاک می‌کند؛ برای افزودن از &gt;&gt; استفاده کن.</p>}
    </>
  )
}
