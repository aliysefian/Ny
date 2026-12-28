import { commands, getCommand } from './commands'
import { baseName, normalizePath } from './fs'
import type { Machine } from './machine'
import type { ExecRecord, Issue } from './types'
import { own } from './util'

/** A Persian explanation of what went wrong. `suggestion` is a command the student may insert (never run) with one click. */
export interface Explanation {
  title: string
  text: string
  suggestion?: string
  /** Stable key for progress statistics ("typo", "missing-operand", …). */
  code: string
}

/** Edit distance with transpositions; small words only. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0]![j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
    }
  return d[a.length]![b.length]!
}

export function closest(word: string, list: string[]): string | null {
  const max = word.length <= 3 ? 1 : 2
  let best: string | null = null
  let score = max + 1
  for (const c of list) {
    if (Math.abs(c.length - word.length) > max) continue
    const s = distance(word, c)
    if (s < score) [best, score] = [c, s]
  }
  return best
}

const WINDOWS: Record<string, string> = { dir: 'ls', cls: 'clear', copy: 'cp', move: 'mv', del: 'rm', erase: 'rm', ren: 'mv', md: 'mkdir', rd: 'rmdir', ipconfig: 'ip addr', tracert: 'traceroute', tasklist: 'ps aux', taskkill: 'kill', notepad: 'nano', findstr: 'grep' }
const REAL_BUT_MISSING = new Set(['apt', 'apt-get', 'vim', 'vi', 'ssh', 'scp', 'wget', 'curl', 'tar', 'zip', 'unzip', 'gzip', 'systemctl', 'service', 'awk', 'sed', 'diff', 'ifconfig', 'netstat', 'python', 'python3', 'gcc', 'make', 'git', 'emacs', 'crontab', 'mount', 'fdisk', 'reboot', 'shutdown', 'dmesg', 'journalctl', 'locate', 'whereis', 'info', 'watch', 'xargs', 'htop', 'dpkg', 'snap', 'adduser', 'deluser', 'fg', 'bg', 'read', 'let', 'seq', 'basename', 'dirname', 'yes'])

const replaceFirst = (line: string, from: string, to: string) => line.replace(from, () => to)

/** Standard Persian keyboard: what the same keys produce with the English layout. */
const PERSIAN_KEYS = Object.fromEntries([...'ضصثقفغعهخحشسیبلاتنمظطزرذدپوكيژئ'].map((c, i) => [c, 'qwertyuiopasdfghjklzxcvbnm,;dcm'[i]!]))
const toEnglishKeys = (s: string) => [...s].map((c) => PERSIAN_KEYS[c] ?? c).join('')

function unknownCommand(name: string, line: string): Explanation {
  const names = commands.map((c) => c.name)
  if (/[\u0600-\u06ff]/.test(name)) {
    const typed = toEnglishKeys(line)
    return { code: 'keyboard', title: 'صفحه‌کلید فارسی است', text: 'دستورهای لینوکس با حروف انگلیسی نوشته می‌شوند. زبان صفحه‌کلید را به انگلیسی تغییر بده (معمولاً Alt+Shift یا Super+Space).', suggestion: names.includes(typed.trim().split(/\s+/)[0]!) ? typed : undefined }
  }
  if (name.startsWith('cd') && /^cd(\.\.|\/|~)/.test(name))
    return { code: 'missing-space', title: 'فاصله جا افتاده است', text: 'بین دستور cd و مسیر بعد از آن باید یک فاصله قرار دهی؛ وگرنه لینوکس همه را یک نام دستور می‌بیند.', suggestion: replaceFirst(line, name, `cd ${name.slice(2)}`) }
  const lower = name.toLowerCase()
  if (lower !== name && names.includes(lower))
    return { code: 'case', title: 'حروف کوچک و بزرگ', text: `لینوکس به حروف کوچک و بزرگ حساس است. دستور صحیح ${lower} است.`, suggestion: replaceFirst(line, name, lower) }
  const glued = /^([a-z]+)(-\w+)$/.exec(name)
  if (glued && names.includes(glued[1]!))
    return { code: 'missing-space', title: 'فاصله جا افتاده است', text: `بین دستور ${glued[1]} و گزینهٔ ${glued[2]} باید یک فاصله قرار دهی.`, suggestion: replaceFirst(line, name, `${glued[1]} ${glued[2]}`) }
  const windows = own(WINDOWS, lower)
  if (windows) return { code: 'windows', title: 'این دستور ویندوز است', text: `${name} در خط فرمان ویندوز کار می‌کند. در لینوکس برای همین کار از ${windows} استفاده می‌کنیم.`, suggestion: replaceFirst(line, name, windows) }
  if (REAL_BUT_MISSING.has(name)) return { code: 'unsupported', title: 'در این آزمایشگاه نیست', text: `${name} یک دستور واقعی لینوکس است ولی در این شبیه‌ساز پیاده‌سازی نشده است. فهرست دستورهای موجود را در بخش «مرجع دستورات» ببین.` }
  const near = closest(lower, names)
  if (near) return { code: 'typo', title: 'غلط تایپی؟', text: `دستوری با نام ${name} پیدا نشد. شاید منظورت ${near} بوده است؟`, suggestion: replaceFirst(line, name, near) }
  return { code: 'unknown-command', title: 'دستور ناشناخته', text: `پوسته برنامه‌ای با نام ${name} پیدا نکرد. املای دستور را بررسی کن یا از بخش «مرجع دستورات» دستور مناسب را پیدا کن.` }
}

function similarEntry(m: Machine, path: string, cwd: string): string | null {
  const full = normalizePath(path, cwd)
  const parent = m.fs.peek(normalizePath(`${full}/..`))
  if (parent?.type !== 'directory') return null
  const name = baseName(full)
  const names = m.fs.childrenOf(parent).map((n) => n.name)
  return names.find((n) => n.toLowerCase() === name.toLowerCase() && n !== name) ?? closest(name, names)
}

function explainIssue(issue: Issue, record: ExecRecord, m: Machine): Explanation | null {
  const { kind, command, detail = '' } = issue
  const { line } = record
  const cwd = record.before.cwd
  const def = getCommand(command)
  const example = def?.examples[0]?.cmd
  switch (kind) {
    case 'unknown-command':
      if (command === 'sudo') return { code: 'sudo-builtin', title: 'sudo و دستورهای داخلی', text: `${detail} داخل خود پوسته است و فایل جداگانه‌ای ندارد؛ برای همین sudo آن را پیدا نمی‌کند. برای کار در پوشه‌های محدود، مثلاً sudo ls /root را بنویس یا با sudo -i یک پوستهٔ مدیر باز کن.` }
      return unknownCommand(detail || command, line)
    case 'missing-operand':
      if (command === 'mkdir') return { code: kind, title: 'نام پوشه کجاست؟', text: 'دستور mkdir به نام پوشه نیاز دارد. نامی برای پوشهٔ تازه بنویس.', suggestion: 'mkdir ' }
      if ((command === 'cp' || command === 'mv') && detail) return { code: kind, title: 'مقصد را ننوشته‌ای', text: `دستور ${command} دو چیز می‌خواهد: اول مبدأ (که نوشته‌ای: ${detail}) و بعد مقصد.`, suggestion: `${line.trimEnd()} ` }
      if (detail.startsWith('-')) return { code: kind, title: 'مقدار گزینه جا افتاده است', text: `گزینهٔ ${detail} در دستور ${command} بعد از خودش یک مقدار می‌خواهد.${example ? ` نمونهٔ درست: ${example}` : ''}` }
      return { code: kind, title: 'دستور کامل نیست', text: `دستور ${command} برای اجرا به اطلاعات بیشتری (آرگومان) نیاز دارد؛ مثلاً نام فایل یا پوشه.${example ? ` نمونه: ${example}` : ''}` }
    case 'extra-operand':
      if (command === 'cd') return { code: 'spaces', title: 'نام فاصله‌دار؟', text: 'دستور cd فقط یک مسیر می‌گیرد. اگر نام پوشه فاصله دارد، آن را داخل نقل‌قول بگذار.', suggestion: `cd "${detail}"` }
      return { code: kind, title: 'آرگومان اضافی', text: `دستور ${command} به «${detail}» نیازی ندارد. آن را حذف کن.` }
    case 'bad-option': {
      if (command === 'ls' && detail === '--la') return { code: kind, title: 'یک خط تیره کافی است', text: 'گزینه‌های یک‌حرفی فقط یک خط تیره می‌خواهند.', suggestion: 'ls -la' }
      const lower = detail.toLowerCase()
      const swap = lower !== detail && def?.options?.some((o) => o.flags.split(/[ ,=]/).includes(lower))
      return { code: kind, title: 'گزینهٔ نامعتبر', text: `دستور ${command} گزینه‌ای به نام ${detail} ندارد.${swap ? ` حرف کوچک و بزرگ فرق دارد؛ شاید منظورت ${lower} بوده است.` : ''} برای دیدن گزینه‌های درست بنویس: ${def?.builtin ? `help ${command}` : `${command} --help`}`, suggestion: swap ? line.replace(detail, lower) : def?.builtin ? `help ${command}` : `${command} --help` }
    }
    case 'unsupported-option':
      return { code: kind, title: 'در این شبیه‌ساز پشتیبانی نمی‌شود', text: `${detail} در لینوکس واقعی معنا دارد ولی این شبیه‌ساز آن را پیاده‌سازی نکرده است. اشتباه از تو نیست؛ گزینه‌های موجود را در مرجع دستور ${command} ببین.` }
    case 'bad-argument':
      if (command === 'chmod') return { code: kind, title: 'سطح دسترسی نامعتبر', text: `«${detail}» یک سطح دسترسی درست نیست. در روش عددی سه رقم بین ۰ تا ۷ بنویس (مثل 644) یا از روش حرفی مثل u+x استفاده کن. یادت باشد: اول سطح دسترسی، بعد نام فایل.` }
      if (command === 'rm' && detail === '/') return { code: 'danger', title: 'خطرناک!', text: 'این دستور کل سیستم را پاک می‌کرد. لینوکس جلوی آن را گرفت؛ هیچ‌وقت آن را روی سیستم واقعی امتحان نکن.' }
      if (command === 'kill') return { code: kind, title: 'شمارهٔ فرایند را بررسی کن', text: 'دستور kill شمارهٔ فرایند (PID) را می‌خواهد و آن فرایند باید در حال اجرا باشد. شماره را با ps aux پیدا کن.', suggestion: 'ps aux' }
      if (command === 'help') return { code: kind, title: 'دستور داخلی نیست', text: `help فقط برای دستورهای داخلی پوسته است. برای ${detail} از --help یا man استفاده کن.`, suggestion: getCommand(detail) ? `${detail} --help` : undefined }
      if (command === 'su' || command === 'id' || command === 'passwd' || command === 'userdel' || command === 'usermod') return { code: kind, title: 'چنین کاربر یا گروهی نیست', text: `نام «${detail}» در این سیستم ثبت نشده است. فهرست کاربران در فایل /etc/passwd است؛ به حروف کوچک و بزرگ هم دقت کن.`, suggestion: 'cat /etc/passwd' }
      return { code: kind, title: 'مقدار نامعتبر', text: `دستور ${command} مقدار «${detail}» را نمی‌پذیرد.${example ? ` نمونهٔ درست: ${example}` : ''}` }
    case 'not-found': {
      if (command === 'redirect') return { code: kind, title: 'مسیر فایل پیدا نشد', text: `«${detail}» باز نشد. علامت > فایل می‌سازد ولی پوشه نمی‌سازد؛ مطمئن شو پوشهٔ مقصد وجود دارد و برای < خود فایل وجود دارد.` }
      const near = similarEntry(m, detail, cwd)
      const name = baseName(detail)
      if (near) {
        const cased = near.toLowerCase() === name.toLowerCase()
        return { code: cased ? 'case' : 'typo', title: 'نام را دوباره نگاه کن', text: `«${detail}» وجود ندارد، ولی «${near}» هست.${cased ? ' لینوکس به حروف کوچک و بزرگ حساس است.' : ' شاید غلط تایپی باشد؟'}`, suggestion: line.includes(name) ? replaceFirst(line, name, /\s/.test(near) ? `"${near}"` : near) : undefined }
      }
      if (detail.startsWith('/') && m.fs.peek(normalizePath(detail.slice(1), cwd)))
        return { code: 'absolute-path', title: 'علامت / در ابتدای مسیر', text: `مسیری که با / شروع شود از ریشهٔ سیستم حساب می‌شود. «${detail.slice(1)}» در همین پوشه است؛ آن را بدون / بنویس.`, suggestion: replaceFirst(line, detail, detail.slice(1)) }
      if (command === 'mkdir') return { code: 'parents', title: 'پوشهٔ والد وجود ندارد', text: 'یکی از پوشه‌های میانی این مسیر هنوز ساخته نشده است. اول آن را بساز یا با گزینهٔ -p همه را با هم بساز.', suggestion: line.replace(/^(\s*(?:sudo )?mkdir)(?! -p)/, '$1 -p') }
      if (command === 'cd') return { code: kind, title: 'پوشه پیدا نشد', text: `پوشه‌ای با نام ${detail} در مسیر فعلی وجود ندارد. ابتدا با دستور ls محتویات مسیر را بررسی کن.`, suggestion: 'ls' }
      return { code: kind, title: 'فایل یا پوشه پیدا نشد', text: `«${detail}» در این مسیر وجود ندارد. با pwd ببین کجا هستی و با ls محتوای پوشه را بررسی کن.`, suggestion: 'ls' }
    }
    case 'permission': {
      if (command === 'redirect' && /\bsudo\b/.test(line)) return { code: 'sudo-redirect', title: 'sudo شامل علامت > نمی‌شود', text: 'فایل بعد از > را پوستهٔ خودت باز می‌کند، نه sudo. برای نوشتن در فایل سیستمی از tee کمک بگیر: echo متن | sudo tee فایل' }
      const script = detail.includes('/') && command === detail
      if (script) return { code: 'not-executable', title: 'اجازهٔ اجرا ندارد', text: 'این فایل اجازهٔ اجرا (x) ندارد. با ls -l دسترسی‌هایش را ببین و با chmod u+x اجازهٔ اجرا بده.', suggestion: `chmod u+x ${detail}` }
      const root = record.commands.at(-1)?.user === 'root'
      return { code: kind, title: 'اجازهٔ این کار را نداری', text: root ? 'حتی کاربر ریشه هم این‌جا محدود است؛ پیام را با دقت بخوان.' : `کاربر ${record.before.user} برای این کار سطح دسترسی لازم را ندارد. با ls -l مالک و دسترسی‌ها را ببین. اگر کار مدیریتی است، آن را با sudo اجرا کن.`, suggestion: root || /\bsudo\b/.test(line) || command === 'redirect' || command === 'cd' ? undefined : `sudo ${line.trim()}` }
    }
    case 'not-directory':
      return { code: kind, title: 'این پوشه نیست', text: `«${detail}» یک فایل است، نه پوشه؛ برای همین این کار روی آن ممکن نیست.` }
    case 'is-directory':
      if (command === 'cp') return { code: kind, title: 'کپی پوشه', text: 'برای کپی یک پوشه با همهٔ محتوایش باید گزینهٔ -r را بنویسی.', suggestion: line.replace(/\bcp\b/, 'cp -r') }
      if (command === 'rm') return { code: kind, title: 'حذف پوشه', text: `«${detail}» پوشه است. اگر خالی است از rmdir استفاده کن. برای حذف پوشه با محتوایش -r لازم است؛ اول با ls ببین داخلش چیست.`, suggestion: `ls ${detail}` }
      if (command === 'cat' || command === 'less' || command === 'nano') return { code: kind, title: 'این یک پوشه است', text: `${command} برای فایل است. برای دیدن محتوای پوشه از ls استفاده کن.`, suggestion: `ls ${detail}` }
      return { code: kind, title: 'این یک پوشه است', text: `«${detail}» پوشه است و این دستور یک فایل می‌خواهد.` }
    case 'exists':
      return { code: kind, title: 'از قبل وجود دارد', text: `«${detail}» از قبل ساخته شده است. نام دیگری انتخاب کن یا از همان استفاده کن.` }
    case 'not-empty':
      return { code: kind, title: 'پوشه خالی نیست', text: 'rmdir فقط پوشهٔ خالی را حذف می‌کند. با ls -a محتوایش را ببین (شاید فایل مخفی داشته باشد).', suggestion: `ls -a ${detail}` }
    case 'auth':
      if (detail === 'root') return { code: kind, title: 'رمز پذیرفته نشد', text: 'رمز همان کاربر مقصد لازم است. اگر هنوز برای root رمزی نگذاشته‌ای، اول sudo passwd root را اجرا کن.', suggestion: 'sudo passwd root' }
      if (detail === 'new-password') return { code: kind, title: 'رمز عوض نشد', text: 'رمز تازه باید دو بار کاملاً یکسان نوشته شود. طبیعی است که هنگام نوشتن چیزی نمی‌بینی.' }
      return { code: kind, title: 'رمز اشتباه است', text: 'رمز فرضی کاربر student در این آزمایشگاه همان کلمهٔ student است. هنگام نوشتن رمز چیزی روی صفحه دیده نمی‌شود.' }
    case 'not-sudoer':
      return { code: kind, title: 'عضو گروه sudo نیست', text: `کاربر ${detail} اجازهٔ استفاده از sudo را ندارد. مدیر می‌تواند او را با usermod -aG sudo ${detail} به گروه sudo اضافه کند.` }
    case 'syntax':
      if (/end of file/.test(detail)) return { code: kind, title: 'دستور نیمه‌تمام ماند', text: 'نقل‌قول یا پرانتزی باز مانده یا بعد از | و && چیزی ننوشته‌ای. وقتی پوسته علامت > نشان می‌دهد یعنی منتظر ادامهٔ دستور است؛ با Ctrl+C لغوش کن.' }
      if (/not supported/.test(detail)) return { code: 'unsupported', title: 'در این شبیه‌ساز پشتیبانی نمی‌شود', text: 'این بخش از زبان bash در آزمایشگاه پیاده‌سازی نشده است. فهرست امکانات پوسته را در راهنما ببین.' }
      return { code: kind, title: 'ساختار دستور درست نیست', text: 'یکی از نشانه‌های | و > و & و ; در جای درستی نیست. اگر این نشانه بخشی از متن است، آن را داخل نقل‌قول بگذار.' }
    case 'limit':
      return { code: kind, title: 'محدودیت آزمایشگاه', text: 'این کار از سقف مجاز آزمایشگاه (حجم فایل، خروجی یا تعداد دستور) بیشتر شد و متوقف شد تا مرورگر کند نشود.' }
    case 'network':
      if (detail === 'unreachable') return { code: kind, title: 'شبکه قطع است', text: 'کارت شبکهٔ این رایانه خاموش یا قطع است. وضعیت eth0 را با ip addr ببین.', suggestion: 'ip addr' }
      if (detail === 'no-reply') return { code: kind, title: 'پاسخی نیامد', text: 'نشانی درست است ولی آن رایانه پاسخ نمی‌دهد؛ شاید خاموش باشد.' }
      return { code: kind, title: 'این نام پیدا نشد', text: `نشانی «${detail}» پیدا نشد. این آزمایشگاه به اینترنت واقعی وصل نیست؛ نام‌های ساختگی server.lab و school.example را امتحان کن.` }
    default:
      return null
  }
}

/** Explains the first problem of the last command, or a risky habit that worked. Deterministic: no network, no AI. */
export function explain(record: ExecRecord, m: Machine): Explanation | null {
  for (const issue of record.issues) {
    const e = explainIssue(issue, record, m)
    if (e) return e
  }
  const chmod = record.events.find((e) => e.type === 'chmod')
  if (chmod?.after === 0o777) return { code: 'chmod-777', title: 'دسترسی 777 خطرناک است', text: 'حالا هر کاربری می‌تواند این فایل را بخواند، تغییر دهد و اجرا کند. معمولاً 644 برای فایل و 755 برای اسکریپت و پوشه کافی است.' }
  const last = record.commands.at(-1)
  if (last?.name === 'mv' && last.argv.length === 3 && !last.argv[2]!.includes('.') && !last.argv[2]!.includes('/')) {
    const move = record.events.find((e) => e.type === 'move' && e.nodeType === 'file')
    if (move && baseName(move.path) === last.argv[2]) return { code: 'mv-rename', title: 'فایل تغییر نام داد', text: `پوشه‌ای به نام ${last.argv[2]} وجود نداشت؛ پس mv نام فایل را به ${last.argv[2]} عوض کرد. اگر می‌خواستی فایل داخل پوشه برود، اول پوشه را بساز.` }
  }
  return null
}
