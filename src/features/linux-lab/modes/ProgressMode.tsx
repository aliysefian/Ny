import { Award, Download, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { formatMinutes, formatPersianDate } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { Avatar, avatarIcons } from '../components/Avatar'
import { download } from '../components/download'
import { Confirm } from '../components/Workbench'
import { challenges, getChallenge } from '../curriculum/challenges'
import { getExam } from '../curriculum/exams'
import { getLesson, lessons } from '../curriculum/lessons'
import { modules } from '../curriculum/modules'
import { commands } from '../engine/commands'
import { AVATARS, MAX_IMPORT_BYTES, type Profile } from '../storage/schema'
import { badges, isChallengeDone, isLessonDone, level, mastery, masteryFa, modulePercent, xp, type Mastery } from '../storage/stats'
import { lab, useLabState } from '../storage/store'
import { fa, to } from './shared'

const mistakeFa: Record<string, string> = {
  typo: 'غلط تایپی', case: 'حروف کوچک و بزرگ', 'missing-space': 'فاصلهٔ جاافتاده', 'missing-operand': 'آرگومان جاافتاده', 'bad-option': 'گزینهٔ نامعتبر', 'not-found': 'فایل یا پوشهٔ ناموجود', permission: 'نداشتن دسترسی',
  auth: 'رمز اشتباه', syntax: 'ساختار دستور', windows: 'دستور ویندوز', 'unknown-command': 'دستور ناشناخته', 'is-directory': 'پوشه به‌جای فایل', 'not-directory': 'فایل به‌جای پوشه', keyboard: 'صفحه‌کلید فارسی', parents: 'نبودن پوشهٔ والد',
  exists: 'نام تکراری', 'not-empty': 'پوشهٔ پر', spaces: 'نام فاصله‌دار', 'bad-argument': 'مقدار نامعتبر', 'absolute-path': 'مسیر مطلق و نسبی', network: 'مشکل شبکه', 'extra-operand': 'آرگومان اضافی',
}

export function ProgressMode() {
  const { progress: p, persistent, recovered } = useLabState()
  const [resetting, setResetting] = useState(false)
  const points = xp(p)
  const lv = level(points)
  const total = Object.values(p.commands).reduce((s, c) => s + c.runs, 0)
  const ok = Object.values(p.commands).reduce((s, c) => s + c.ok, 0)
  const stats: [string, string][] = [
    ['درس', `${fa(lessons.filter((l) => isLessonDone(p, l.id)).length)} از ${fa(lessons.length)}`],
    ['چالش', `${fa(challenges.filter((c) => isChallengeDone(p, c.id)).length)} از ${fa(challenges.length)}`],
    ['دستور اجراشده', fa(total)],
    ['اجرای موفق', total ? `${fa(Math.round((ok / total) * 100))}٪` : '—'],
    ['دستور متفاوت', `${fa(Object.values(p.commands).filter((c) => c.ok > 0).length)} از ${fa(commands.length)}`],
    ['راهنمایی', fa(p.hintsUsed)],
    ['زمان فعال', p.activeSeconds < 60 ? 'کمتر از یک دقیقه' : formatMinutes(Math.round(p.activeSeconds / 60))],
  ]
  const mistakes = Object.entries(p.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const heading = 'section-label mb-3'
  return (
    <div className="space-y-10">
      {!persistent && <p role="alert" className="rounded-md border border-danger bg-danger-soft p-3 text-sm">حافظهٔ مرورگر در دسترس یا خالی نیست. پیشرفتت تا بستن این صفحه می‌ماند؛ از «خروجی گرفتن» استفاده کن.</p>}
      {recovered && <p role="alert" className="rounded-md border border-accent bg-accent-soft p-3 text-sm">پیشرفت ذخیره‌شدهٔ این نمایه خوانده نشد و از نو شروع شد. اگر فایل خروجی داری، آن را وارد کن.</p>}
      <section aria-labelledby="pg-summary" className="card p-5">
        <h2 id="pg-summary" className="text-lg font-extrabold">سطح {fa(lv.level)} · {fa(points)} امتیاز</h2>
        <div className="my-2 flex items-center gap-3 text-xs text-muted"><Progress value={Math.round(((points - lv.from) / (lv.to - lv.from)) * 100)} label="پیشرفت تا سطح بعد" /><span className="whitespace-nowrap">{fa(lv.to - points)} تا سطح بعد</span></div>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{stats.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-extrabold">{v}</dd></div>)}</dl>
        <p className="mt-3 text-xs text-muted">امتیاز فقط با کامل کردن درس، چالش و بهترین نتیجهٔ آزمون زیاد می‌شود؛ تکرار یک دستور امتیاز ندارد.</p>
      </section>

      <section aria-labelledby="pg-badges">
        <h2 id="pg-badges" className={heading}>نشان‌ها</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {badges(p).map((b) => (
            <li key={b.id} data-earned={b.earned} className={cn('card flex gap-3 p-3', b.earned ? 'border-accent bg-accent-soft' : 'text-muted')}>
              <Award aria-hidden className={cn('size-7 shrink-0', b.earned ? 'text-accent-ink' : 'text-muted')} strokeWidth={1.5} />
              <div><p className="font-bold">{b.titleFa}</p><p className="text-sm">{b.earned ? 'گرفته‌ای!' : b.textFa}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <Profiles />

      <section aria-labelledby="pg-modules">
        <h2 id="pg-modules" className={heading}>پیشرفت فصل‌ها</h2>
        <ul className="grid gap-x-8 gap-y-2 md:grid-cols-2">
          {modules.map((m) => <li key={m.id} className="flex items-center gap-3 text-sm"><span className="w-52 shrink-0">{fa(m.number)}. {m.titleFa}</span><Progress value={modulePercent(p, m.id)} label={m.titleFa} /><span className="w-10 text-xs">{fa(modulePercent(p, m.id))}٪</span></li>)}
        </ul>
      </section>

      <section aria-labelledby="pg-commands">
        <h2 id="pg-commands" className={heading}>تسلط بر دستورها</h2>
        {(['mastered', 'practiced', 'seen'] as Mastery[]).map((level_) => {
          const names = commands.filter((c) => mastery(p, c.name) === level_)
          return names.length > 0 && <p key={level_} className="mb-2 text-sm"><strong>{masteryFa[level_]}: </strong>{names.map((c) => <Link key={c.name} to={to('reference', { cmd: c.name })} className="me-2 inline-block font-mono">{c.name}</Link>)}</p>
        })}
        {!Object.keys(p.commands).length && <p className="text-muted">هنوز دستوری اجرا نکرده‌ای.</p>}
        {mistakes.length > 0 && <p className="text-sm"><strong>اشتباه‌های پرتکرار: </strong>{mistakes.map(([k, n]) => `${mistakeFa[k] ?? 'موارد دیگر'} (${fa(n)})`).join('، ')}</p>}
      </section>

      {p.recent.length > 0 && (
        <section aria-labelledby="pg-recent">
          <h2 id="pg-recent" className={heading}>فعالیت‌های اخیر</h2>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {p.recent.slice(0, 8).map((r) => {
              const title = r.kind === 'lesson' ? getLesson(r.id)?.titleFa : r.kind === 'challenge' ? getChallenge(r.id)?.titleFa : getExam(r.id)?.titleFa
              return title && <li key={r.kind + r.id} className="flex flex-wrap gap-3 py-2"><Link to={r.kind === 'lesson' ? to('learn', { lesson: r.id }) : r.kind === 'challenge' ? to('challenge', { id: r.id }) : to('exam')}>{title}</Link><span className="text-muted">{formatPersianDate(r.at)}</span></li>
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="pg-reset" className="border-t border-line pt-6">
        <h2 id="pg-reset" className="font-extrabold">پاک کردن پیشرفت</h2>
        <p className="text-sm text-muted">پیشرفت و همهٔ رایانه‌های مجازی این نمایه پاک می‌شود. نمایه‌های دیگر تغییری نمی‌کنند.</p>
        <Button variant="danger" size="sm" className="mt-2" onClick={() => setResetting(true)}><Trash2 aria-hidden />پاک کردن پیشرفت من</Button>
        <Confirm open={resetting} onOpenChange={setResetting} title="همهٔ پیشرفت پاک شود؟" text="درس‌ها، چالش‌ها، نتیجهٔ آزمون‌ها و فایل‌های مجازی این نمایه برای همیشه پاک می‌شود. اگر لازم است، اول خروجی بگیر." action="بله، پاک کن" onConfirm={() => void lab.resetProgress()} />
      </section>
    </div>
  )
}

function Profiles() {
  const { profiles, profile } = useLabState()
  const [form, setForm] = useState<{ id: string | null; name: string; avatar: Profile['avatar'] } | null>(null)
  const [deleting, setDeleting] = useState<Profile | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const load = async (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_IMPORT_BYTES) return setMessage({ ok: false, text: 'این فایل بزرگ‌تر از حد مجاز است.' })
    const r = await lab.importProfile(await f.text())
    setMessage(r.ok ? { ok: true, text: `نمایهٔ «${r.name}» وارد شد و الان فعال است.` } : { ok: false, text: r.error })
  }
  return (
    <section aria-labelledby="pg-profiles" data-testid="profiles">
      <h2 id="pg-profiles" className="section-label mb-3">نمایه‌های این دستگاه</h2>
      <p className="mb-3 text-sm text-muted">نمایه حساب کاربری نیست: رمز ندارد، به اینترنت فرستاده نمی‌شود و با دستگاه‌های دیگر هماهنگ نمی‌شود. هر کسی که با این مرورگر کار کند آن را می‌بیند. برای بردن پیشرفت به دستگاه دیگر، خروجی بگیر و آن‌جا وارد کن.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {profiles.list.map((p) => (
          <li key={p.id} className={cn('card flex items-center gap-3 p-3', p.id === profile.id && 'border-primary')}>
            <Avatar id={p.avatar} className="size-8 shrink-0 text-primary" />
            <div className="min-w-0 flex-1"><p className="truncate font-bold">{p.name}</p>{p.id === profile.id ? <p className="text-xs text-primary-dark">فعال</p> : <button type="button" className="min-h-8 text-sm text-primary underline" onClick={() => lab.switchProfile(p.id)}>انتخاب<span className="sr-only"> {p.name}</span></button>}</div>
            <Button variant="ghost" size="icon" aria-label={`ویرایش ${p.name}`} onClick={() => setForm({ id: p.id, name: p.name, avatar: p.avatar })}><Pencil aria-hidden /></Button>
            <Button variant="ghost" size="icon" aria-label={`حذف ${p.name}`} onClick={() => setDeleting(p)}><Trash2 aria-hidden /></Button>
          </li>
        ))}
      </ul>
      {form && (
        <form
          className="card mt-3 space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!form.name.trim()) return
            if (form.id) lab.editProfile(form.id, { name: form.name, avatar: form.avatar })
            else if (!lab.createProfile(form.name, form.avatar)) setMessage({ ok: false, text: 'تعداد نمایه‌ها به سقف ۲۰ رسیده است.' })
            setForm(null)
          }}
        >
          <label className="block text-sm font-bold">نام نمایه<input autoFocus required maxLength={40} className="field mt-1 max-w-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <fieldset>
            <legend className="text-sm font-bold">تصویر</legend>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((a) => (
                <label key={a} className={cn('grid size-11 cursor-pointer place-items-center rounded-md border has-focus-visible:outline-3 has-focus-visible:outline-primary', form.avatar === a ? 'border-primary bg-primary-soft' : 'border-line')}>
                  <input type="radio" name="avatar" className="sr-only" aria-label={avatarIcons[a].fa} checked={form.avatar === a} onChange={() => setForm({ ...form, avatar: a })} />
                  <Avatar id={a} className="size-6" />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2"><Button type="submit" size="sm">{form.id ? 'ذخیره' : 'ساخت نمایه'}</Button><Button variant="ghost" size="sm" onClick={() => setForm(null)}>انصراف</Button></div>
        </form>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setForm({ id: null, name: '', avatar: 'cat' })}><Plus aria-hidden />نمایهٔ تازه</Button>
        <Button variant="secondary" size="sm" onClick={() => void lab.exportProfile().then((json) => download(`linux-lab-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json'))}><Download aria-hidden />خروجی گرفتن از نمایهٔ فعال</Button>
        <Button variant="secondary" size="sm" onClick={() => file.current?.click()}><Upload aria-hidden />وارد کردن</Button>
        <input ref={file} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="فایل نمایه" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      <p role="status" className={cn('mt-2 text-sm', message?.ok ? 'text-success' : 'text-danger')}>{message?.text}</p>
      <Confirm open={deleting !== null} onOpenChange={() => setDeleting(null)} title={`حذف «${deleting?.name ?? ''}»؟`} text="پیشرفت و رایانه‌های مجازی این نمایه برای همیشه پاک می‌شود. اگر لازم است، اول خروجی بگیر." action="بله، حذف کن" onConfirm={() => deleting && void lab.deleteProfile(deleting.id)} />
    </section>
  )
}
