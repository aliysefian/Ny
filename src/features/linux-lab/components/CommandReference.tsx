import { ArrowRight, SquareTerminal } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { normalizePersian, toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { modules } from '../curriculum/modules'
import { textbook } from '../curriculum/textbook'
import { commands, getCommand } from '../engine/commands'
import type { CommandCategory, CommandDef, CommandLevel } from '../engine/types'
import { mastery, masteryFa } from '../storage/stats'
import { useLabState } from '../storage/store'
import { Mixed } from './RichText'

export const categoryFa: Record<CommandCategory, string> = { session: 'نشست و راهنما', navigation: 'مسیرها', files: 'فایل و پوشه', text: 'متن', users: 'کاربران و دسترسی', system: 'سیستم', shell: 'پوسته', network: 'شبکه' }
export const levelFa: Record<CommandLevel, string> = { beginner: 'مقدماتی', intermediate: 'متوسط', advanced: 'پیشرفته' }

interface Props {
  /** Puts an example on the command line. Never runs it. */
  onTry: (command: string) => void
  selected: string | null
  onSelect: (name: string | null) => void
  compact?: boolean
}

const haystack = new Map(
  commands.map((c) => [c.name, normalizePersian([c.name, c.summary, c.fa.title, c.fa.desc, ...textbook.filter((t) => t.name === c.name).map((t) => `${t.command} ${t.fa}`), ...(c.options ?? []).map((o) => `${o.flags} ${o.fa}`)].join(' '))]),
)

export function CommandReference({ onTry, selected, onSelect, compact }: Props) {
  const { progress } = useLabState()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [lvl, setLevel] = useState('')
  const [module, setModule] = useState('')
  const [kind, setKind] = useState('')
  const [learned, setLearned] = useState('')
  const words = normalizePersian(query).split(' ').filter(Boolean)
  const list = commands
    .filter((c) =>
      (!category || c.category === category) && (!lvl || c.level === lvl) && (!module || c.module === module) &&
      (!kind || (kind === 'core') === !!c.textbook) && (!learned || (learned === 'yes') === ((progress.commands[c.name]?.ok ?? 0) > 0)) &&
      words.every((w) => haystack.get(c.name)!.includes(w)))
    // An exact name comes first, then names that start with the query.
    .sort((a, b) => rank(b.name, words[0]) - rank(a.name, words[0]) || a.name.localeCompare(b.name))
  const def = selected ? getCommand(selected) : undefined

  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <select aria-label={label} className="field !min-h-10 min-w-0" value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}: همه</option>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  )

  return (
    <div className={cn(!compact && 'grid gap-6 lg:grid-cols-[minmax(18rem,24rem)_1fr]')} data-testid="reference">
      <div className={cn('space-y-3', def && (compact ? 'hidden' : 'max-lg:hidden'))}>
        <input type="search" aria-label="جست‌وجو در دستورها" placeholder="نام دستور یا کاری که می‌خواهی…" className="field" value={query} onChange={(e) => setQuery(e.target.value)} />
        {!compact && (
          <div className="grid grid-cols-2 gap-2">
            {select('دسته', category, setCategory, Object.entries(categoryFa))}
            {select('سطح', lvl, setLevel, Object.entries(levelFa))}
            {select('فصل', module, setModule, modules.map((m) => [m.id, `${toPersianDigits(m.number)}. ${m.titleFa}`]))}
            {select('منبع', kind, setKind, [['core', 'کتاب درسی'], ['extra', 'تکمیلی']])}
            {select('وضعیت', learned, setLearned, [['yes', 'تمرین‌شده'], ['no', 'تمرین‌نشده']])}
          </div>
        )}
        <p role="status" className="text-sm text-muted">{toPersianDigits(list.length)} دستور</p>
        <ul className="divide-y divide-line border-y border-line">
          {list.map((c) => (
            <li key={c.name}>
              <button type="button" aria-pressed={c.name === selected} className={cn('flex w-full flex-wrap items-center gap-x-3 px-2 py-2 text-start hover:bg-primary-soft', c.name === selected && 'bg-primary-soft')} onClick={() => onSelect(c.name)}>
                <code className="font-bold text-primary-dark">{c.name}</code>
                <span className="text-sm">{c.fa.title}</span>
                {c.textbook && <span className="ms-auto text-xs font-bold text-primary">کتاب</span>}
              </button>
            </li>
          ))}
        </ul>
        {!list.length && <p className="text-sm text-muted">دستوری پیدا نشد. کلمهٔ کوتاه‌تری بنویس{compact ? '.' : ' یا فیلترها را بردار.'}</p>}
      </div>
      {def ? <Entry key={def.name} def={def} compact={compact} state={masteryFa[mastery(progress, def.name)]} onTry={onTry} onSelect={onSelect} /> : !compact && <p className="text-muted max-lg:hidden">یک دستور را از فهرست انتخاب کن.</p>}
    </div>
  )
}
const rank = (name: string, word: string | undefined) => (!word ? 0 : name === word ? 2 : name.startsWith(word) ? 1 : 0)

function Entry({ def, compact, state, onTry, onSelect }: { def: CommandDef; compact?: boolean; state: string; onTry: Props['onTry']; onSelect: Props['onSelect'] }) {
  const mine = textbook.filter((t) => t.name === def.name)
  const heading = 'mt-4 mb-1 font-extrabold'
  return (
    <article className="min-w-0 leading-8" aria-labelledby={`ref-${def.name}`}>
      <Button variant="ghost" size="sm" className={cn(!compact && 'lg:hidden')} onClick={() => onSelect(null)}><ArrowRight aria-hidden />همهٔ دستورها</Button>
      <h3 id={`ref-${def.name}`} className="text-xl font-extrabold"><code>{def.name}</code> <span className="text-base font-bold">{def.fa.title}</span></h3>
      <p className="text-sm text-muted">{categoryFa[def.category]} · {levelFa[def.level]} · {def.textbook ? 'دستور کتاب درسی' : 'دستور تکمیلی'} · {state}</p>
      <p className="mt-2"><Mixed>{def.fa.desc}</Mixed></p>
      {def.root && <p className="mt-1 text-sm text-accent-ink">این دستور برای کار اصلی‌اش دسترسی مدیر (sudo) می‌خواهد.</p>}
      <h4 className={heading}>ساختار</h4>
      <pre tabIndex={0} className="code-block !py-2">{def.usage.join('\n')}</pre>
      {mine.length > 0 && (
        <>
          <h4 className={heading}>در کتاب درسی</h4>
          <ul className="space-y-1">{mine.map((t) => <li key={t.command}><code className="font-bold">{t.command}</code>: {t.fa}</li>)}</ul>
        </>
      )}
      <h4 className={heading}>نمونه‌ها</h4>
      <ul className="space-y-2">
        {def.examples.map((e) => (
          <li key={e.cmd} className="flex flex-wrap items-center gap-2">
            <code className="rounded-xs bg-code-bg px-2 text-sm break-all text-code-ink">{e.cmd}</code>
            <span className="min-w-40 flex-1 text-sm"><Mixed>{e.fa}</Mixed></span>
            <Button variant="secondary" size="sm" aria-label={`امتحان ${e.cmd} در ترمینال`} onClick={() => onTry(e.cmd)}><SquareTerminal aria-hidden />امتحان</Button>
          </li>
        ))}
      </ul>
      {!!def.options?.length && (
        <>
          <h4 className={heading}>گزینه‌ها</h4>
          <dl className="space-y-1">{def.options.map((o) => <div key={o.flags} className="flex flex-wrap gap-x-3"><dt className="ltr font-bold">{o.flags}</dt><dd className="text-sm"><Mixed>{o.fa}</Mixed></dd></div>)}</dl>
        </>
      )}
      {def.mistakes.length > 0 && (
        <>
          <h4 className={heading}>اشتباه‌های رایج</h4>
          <ul className="space-y-1">{def.mistakes.map((m) => <li key={m.wrong}><code className="text-danger">{m.wrong}</code> <span className="text-sm"><Mixed>{m.fa}</Mixed></span></li>)}</ul>
        </>
      )}
      {def.related.length > 0 && (
        <>
          <h4 className={heading}>دستورهای مرتبط</h4>
          <p className="flex flex-wrap gap-2">{def.related.map((r) => <button key={r} type="button" className="min-h-9 rounded-sm border border-line px-2 font-mono text-primary-dark hover:bg-primary-soft" onClick={() => onSelect(r)}>{r}</button>)}</p>
        </>
      )}
    </article>
  )
}
