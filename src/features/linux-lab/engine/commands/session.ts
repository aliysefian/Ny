import { LIMITS } from '../limits'
import { ExitShell } from '../machine'
import { helpText, manText } from '../options'
import type { CommandDef, Ctx, Gen, Session } from '../types'
import { checkPassword, credOf, findUser, groupsOf, readGroups } from '../users'
import { pad } from '../util'
import { commands, getCommand } from './index'

const stamp = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Shows text in the pager on a terminal, or passes it on inside a pipe. */
export function* page(ctx: Ctx, text: string, title: string): Gen<void> {
  if (ctx.tty) yield { type: 'pager', text, title }
  else ctx.out(text)
}

/** Shared by exit and logout. */
function leave(ctx: Ctx): number {
  const code = ctx.args[0] === undefined ? ctx.session.lastExit : Number(ctx.args[0]) & 255
  if (Number.isNaN(code)) return ctx.fail(`${ctx.args[0]}: numeric argument required`, 'bad-argument', ctx.args[0], 2)
  if (ctx.session !== ctx.m.session) throw new ExitShell(code)
  ctx.m.closeSession()
  return code
}

export const sessionCommands: CommandDef[] = [
  {
    name: 'whoami',
    summary: 'Print the user name associated with the current effective user ID',
    usage: ['whoami'],
    category: 'session',
    level: 'beginner',
    module: 'm02',
    textbook: true,
    fa: { title: 'من چه کاربری هستم؟', desc: 'نام کاربری را که اکنون با آن کار می‌کنی نشان می‌دهد. بعد از su یا sudo این نام می‌تواند عوض شده باشد.' },
    examples: [
      { cmd: 'whoami', fa: 'نام کاربر فعلی' },
      { cmd: 'sudo whoami', fa: 'همین دستور با دسترسی کاربر ریشه' },
    ],
    mistakes: [
      { wrong: 'Whoami', fa: 'لینوکس به حروف کوچک و بزرگ حساس است؛ همهٔ حروف این دستور کوچک است.' },
      { wrong: 'who am i', fa: 'دستور whoami یک کلمهٔ پیوسته است.' },
    ],
    related: ['who', 'id', 'su'],
    run: (c) => (c.args.length ? c.fail(`extra operand ‘${c.args[0]}’\nTry 'whoami --help' for more information.`, 'extra-operand', c.args[0]) : c.out(`${c.cred.name}\n`)),
  },
  {
    name: 'who',
    summary: 'Show who is logged on',
    usage: ['who [OPTION]...'],
    options: [
      { flags: '-H, --heading', en: 'print line of column headings', fa: 'سرستون‌ها را هم چاپ می‌کند.' },
      { flags: '-q, --count', en: 'all login names and number of users logged on', fa: 'فقط نام‌ها و تعداد کاربران واردشده را نشان می‌دهد.' },
    ],
    category: 'session',
    level: 'beginner',
    module: 'm02',
    textbook: true,
    fa: { title: 'چه کسانی وارد سیستم شده‌اند؟', desc: 'کاربرانی را که وارد سیستم شده‌اند، همراه با ترمینال و زمان ورودشان نشان می‌دهد. who دربارهٔ همهٔ کاربران واردشده است و whoami فقط دربارهٔ خودت.' },
    examples: [
      { cmd: 'who', fa: 'فهرست کاربران واردشده' },
      { cmd: 'who -H', fa: 'همان فهرست با سرستون' },
    ],
    mistakes: [{ wrong: 'who (بعد از su root)', fa: 'su ورود تازه به سیستم حساب نمی‌شود؛ who همچنان کاربری را نشان می‌دهد که از اول وارد شده است.' }],
    related: ['whoami', 'id', 'uptime'],
    run: (c) => {
      const user = c.m.sessions[0]!.user
      if (c.o.has('q')) return c.out(`${user}\n# users=1\n`)
      if (c.o.has('H')) c.out('NAME     LINE         TIME             COMMENT\n')
      c.out(`${user.padEnd(8)} pts/0        ${stamp(c.m.bootedAt + 90_000)} (console)\n`)
    },
  },
  {
    name: 'id',
    summary: 'Print real and effective user and group IDs',
    usage: ['id [OPTION]... [USER]'],
    options: [
      { flags: '-u, --user', en: 'print only the effective user ID', fa: 'فقط شمارهٔ کاربر (UID) را چاپ می‌کند.' },
      { flags: '-g, --group', en: 'print only the effective group ID', fa: 'فقط شمارهٔ گروه اصلی (GID) را چاپ می‌کند.' },
      { flags: '-G, --groups', en: 'print all group IDs', fa: 'شمارهٔ همهٔ گروه‌ها را چاپ می‌کند.' },
      { flags: '-n, --name', en: 'print a name instead of a number, for -ugG', fa: 'به‌جای شماره، نام را چاپ می‌کند (همراه با -u، -g یا -G).' },
    ],
    category: 'session',
    level: 'beginner',
    module: 'm02',
    fa: { title: 'شناسهٔ کاربر و گروه‌ها', desc: 'شمارهٔ کاربر (UID)، گروه اصلی (GID) و همهٔ گروه‌های یک کاربر را نشان می‌دهد. شمارهٔ کاربر ریشه همیشه صفر است.' },
    examples: [
      { cmd: 'id', fa: 'شناسه‌های کاربر فعلی' },
      { cmd: 'id root', fa: 'شناسه‌های کاربر root' },
      { cmd: 'id -un', fa: 'فقط نام کاربر؛ مثل whoami' },
    ],
    mistakes: [{ wrong: 'id -n', fa: 'گزینهٔ -n به‌تنهایی معنا ندارد و باید همراه -u، -g یا -G بیاید.' }],
    related: ['whoami', 'groups', 'usermod'],
    run: (c) => {
      const name = c.args[0] ?? c.cred.name
      const user = findUser(c.m.fs, name)
      if (!user) return c.fail(`‘${name}’: no such user`, 'bad-argument', name)
      const names = groupsOf(c.m.fs, user)
      const all = readGroups(c.m.fs)
      const gid = (g: string) => all.find((x) => x.name === g)?.gid ?? user.gid
      const n = c.o.has('n')
      if (c.o.has('u')) return c.out(`${n ? user.name : user.uid}\n`)
      if (c.o.has('g')) return c.out(`${n ? names[0] : user.gid}\n`)
      if (c.o.has('G')) return c.out(`${names.map((g) => (n ? g : gid(g))).join(' ')}\n`)
      if (n) return c.fail('cannot print only names or real IDs in default format', 'bad-argument', '-n')
      c.out(`uid=${user.uid}(${user.name}) gid=${user.gid}(${names[0]}) groups=${names.map((g) => `${gid(g)}(${g})`).join(',')}\n`)
    },
  },
  {
    name: 'su',
    summary: 'Run a command with substitute user and group ID',
    usage: ['su [options] [-] [user]'],
    description: 'Change the effective user ID and group ID to that of <user>. With no user given, root is assumed. A mere - implies -l.',
    options: [
      { flags: '-l, --login', en: 'make the shell a login shell (same as -)', fa: 'پوستهٔ ورود کامل: به پوشهٔ خانهٔ کاربر جدید می‌رود و متغیرهای محیطی او را از نو می‌سازد.' },
      { flags: '-c, --command=COMMAND', en: 'pass a single command to the shell with -c', fa: 'فقط همین یک دستور را با کاربر جدید اجرا می‌کند و برمی‌گردد.' },
    ],
    category: 'session',
    level: 'beginner',
    module: 'm09',
    textbook: true,
    dir: '/bin',
    fa: { title: 'رفتن به حساب یک کاربر دیگر', desc: 'یک نشست تازه با کاربر دیگر باز می‌کند و رمز «همان کاربر» را می‌خواهد. su root در همان پوشه می‌ماند ولی su - root مثل ورود کامل است و به /root می‌رود. با exit به نشست قبلی برمی‌گردی.' },
    examples: [
      { cmd: 'su root', fa: 'رفتن به کاربر ریشه، بدون تغییر مسیر جاری' },
      { cmd: 'su - root', fa: 'ورود کامل با کاربر ریشه (مسیر به /root عوض می‌شود)' },
      { cmd: 'su root -c whoami', fa: 'اجرای فقط یک دستور با کاربر ریشه' },
    ],
    mistakes: [
      { wrong: 'su root', fa: 'اگر برای root هنوز رمزی تعیین نشده باشد، ورود با su ممکن نیست. اول با sudo passwd root رمز تعیین کن.' },
      { wrong: 'su Root', fa: 'نام کاربری هم به حروف کوچک و بزرگ حساس است.' },
    ],
    related: ['sudo', 'exit', 'whoami', 'passwd'],
    *run(c): Gen<number> {
      const args = c.args.filter((a) => a !== '-')
      const login = c.o.has('l') || c.args.includes('-')
      const name = args[0] ?? 'root'
      if (!findUser(c.m.fs, name)) return c.fail(`user ${name} does not exist or the user entry does not contain all the required fields`, 'bad-argument', name)
      if (c.cred.uid !== 0) {
        const password = yield { type: 'input', prompt: 'Password: ', secret: true }
        if (password === null || !checkPassword(c.m.fs, name, password)) return c.fail('Authentication failure', 'auth', name)
      }
      const command = c.o.get('c')
      if (command !== undefined) {
        const sub: Session = { ...c.m.subshell(c.session), user: name }
        return yield* c.m.runText(command, sub, credOf(c.m.fs, name), { stdin: c.stdin, out: { write: c.out, tty: c.tty }, err: { write: c.err, tty: true } })
      }
      return openShell(c, name, 'su', login)
    },
  },
  {
    name: 'exit',
    summary: 'Exit the shell',
    usage: ['exit [n]'],
    description: 'Exits the shell with a status of N. If N is omitted, the exit status is that of the last command executed.',
    category: 'session',
    level: 'beginner',
    module: 'm02',
    textbook: true,
    builtin: true,
    fa: { title: 'خروج از نشست فعلی', desc: 'نشست (پوستهٔ) فعلی را می‌بندد. اگر با su به کاربر دیگری رفته باشی، به کاربر قبلی برمی‌گردی؛ در نشست اصلی، ترمینال بسته می‌شود. کلیدهای Ctrl+D هم در خط خالی همین کار را می‌کنند.' },
    examples: [{ cmd: 'exit', fa: 'بستن نشست فعلی و برگشت به نشست قبلی' }],
    mistakes: [{ wrong: 'su student (برای برگشتن از root)', fa: 'این کار یک نشست تازه روی قبلی‌ها باز می‌کند. برای برگشتن باید exit بزنی.' }],
    related: ['su', 'logout'],
    run: leave,
  },
  {
    name: 'logout',
    summary: 'Exit a login shell',
    usage: ['logout [n]'],
    category: 'session',
    level: 'beginner',
    module: 'm02',
    builtin: true,
    fa: { title: 'خروج از پوستهٔ ورود', desc: 'مانند exit است ولی فقط در «پوستهٔ ورود» کار می‌کند؛ مثلاً نشست اصلی یا نشستی که با su - باز شده است.' },
    examples: [{ cmd: 'logout', fa: 'بستن پوستهٔ ورود' }],
    mistakes: [{ wrong: 'logout (بعد از su root)', fa: 'نشستی که با su بدون خط تیره باز شده پوستهٔ ورود نیست؛ از exit استفاده کن.' }],
    related: ['exit'],
    run: (c) => (c.session.login ? leave(c) : c.fail("not login shell: use `exit'", 'other')),
  },
  {
    name: 'clear',
    summary: 'Clear the terminal screen',
    usage: ['clear'],
    category: 'session',
    level: 'beginner',
    module: 'm01',
    textbook: true,
    fa: { title: 'پاک کردن صفحهٔ ترمینال', desc: 'صفحهٔ ترمینال را خالی می‌کند. فایل‌ها و تاریخچهٔ دستورات پاک نمی‌شوند. میان‌بر آن Ctrl+L است.' },
    examples: [{ cmd: 'clear', fa: 'خالی کردن صفحه' }],
    mistakes: [{ wrong: 'cls', fa: 'cls دستور ویندوز است؛ در لینوکس clear بنویس.' }],
    related: ['history'],
    run: (c) => c.out('\u001b[H\u001b[2J'),
  },
  {
    name: 'history',
    summary: 'Display or manipulate the history list',
    usage: ['history [-c] [-d offset] [n]'],
    options: [
      { flags: '-c', en: 'clear the history list by deleting all of the entries', fa: 'همهٔ تاریخچه را پاک می‌کند.' },
      { flags: '-d OFFSET', en: 'delete the history entry at position OFFSET', fa: 'فقط سطر با شمارهٔ داده‌شده را پاک می‌کند.' },
    ],
    category: 'session',
    level: 'beginner',
    module: 'm08',
    textbook: true,
    builtin: true,
    fa: { title: 'تاریخچهٔ دستورات', desc: 'دستورهایی را که در این نشست نوشته‌ای با شماره نشان می‌دهد. با کلیدهای بالا و پایین هم بین آن‌ها حرکت می‌کنی و !5 دستور شمارهٔ ۵ را دوباره اجرا می‌کند.' },
    examples: [
      { cmd: 'history', fa: 'نمایش همهٔ تاریخچه' },
      { cmd: 'history 5', fa: 'پنج دستور آخر' },
      { cmd: 'history -c', fa: 'پاک کردن تاریخچه' },
    ],
    mistakes: [{ wrong: 'clear (برای پاک کردن تاریخچه)', fa: 'clear فقط صفحه را خالی می‌کند. تاریخچه با history -c پاک می‌شود.' }],
    related: ['clear'],
    run: (c) => {
      const h = c.session.history
      if (c.o.has('c')) {
        h.length = 0
        return
      }
      const d = c.o.get('d')
      if (d !== undefined) {
        if (!/^\d+$/.test(d) || !h[Number(d) - 1]) return c.fail(`${d}: history position out of range`, 'bad-argument', d)
        h.splice(Number(d) - 1, 1)
        return
      }
      const n = c.args[0] === undefined ? h.length : Number(c.args[0])
      if (!Number.isInteger(n) || n < 0) return c.fail(`${c.args[0]}: numeric argument required`, 'bad-argument', c.args[0])
      const from = Math.max(0, h.length - n)
      c.out(h.slice(from).map((l, i) => `${String(from + i + 1).padStart(5)}  ${l}\n`).join(''))
    },
  },
  {
    name: 'man',
    summary: 'An interface to the system reference manuals',
    usage: ['man PAGE'],
    category: 'session',
    level: 'beginner',
    module: 'm08',
    textbook: true,
    fa: { title: 'صفحهٔ راهنمای کامل دستور', desc: 'راهنمای کامل یک دستور را به‌صورت صفحه‌ای باز می‌کند. با فاصله یا کلیدهای جهت پایین برو و با q از راهنما خارج شو.' },
    examples: [
      { cmd: 'man ls', fa: 'راهنمای دستور ls' },
      { cmd: 'man mkdir', fa: 'راهنمای دستور mkdir' },
    ],
    mistakes: [
      { wrong: 'man', fa: 'باید بگویی راهنمای کدام دستور را می‌خواهی؛ مثلاً man ls.' },
      { wrong: 'exit (داخل صفحهٔ man)', fa: 'برای خروج از صفحهٔ راهنما کلید q را بزن.' },
    ],
    related: ['help', 'less'],
    *run(c): Gen<number> {
      const name = c.args.find((a) => !/^\d$/.test(a))
      if (!name) {
        c.err('What manual page do you want?\nFor example, try \'man man\'.\n')
        c.issue('missing-operand')
        return 1
      }
      const def = getCommand(name)
      if (!def) {
        c.err(`No manual entry for ${name}\n`)
        c.issue('bad-argument', name)
        return 16
      }
      yield* page(c, manText(def), `Manual page ${name}(1)`)
      return 0
    },
  },
  {
    name: 'help',
    summary: 'Display information about builtin commands',
    usage: ['help [PATTERN]'],
    category: 'session',
    level: 'beginner',
    module: 'm08',
    builtin: true,
    fa: { title: 'راهنمای دستورهای داخلی پوسته', desc: 'راهنمای دستورهایی را نشان می‌دهد که داخل خود پوسته‌اند؛ مانند cd و history. برای دستورهای دیگر از --help یا man استفاده کن.' },
    examples: [
      { cmd: 'help', fa: 'فهرست دستورهای داخلی' },
      { cmd: 'help cd', fa: 'راهنمای cd' },
    ],
    mistakes: [{ wrong: 'help ls', fa: 'ls دستور داخلی پوسته نیست؛ ls --help یا man ls را بنویس.' }],
    related: ['man', 'type'],
    run: showHelp,
  },
]

function showHelp(c: Ctx): number | void {
  const name = c.args[0]
  if (!name) {
    c.out('These shell commands are defined internally. Type `help name\' to find out more about the function `name\'.\n\n')
    const builtins = commands.filter((d) => d.builtin)
    c.out(builtins.map((d) => ` ${d.usage[0]}\n`).join(''))
    c.out('\nPrograms such as ls have their own help: try `ls --help\' or `man ls\'.\n')
    return
  }
  const def = getCommand(name)
  if (def?.builtin) return c.out(helpText(def))
  return c.fail(`no help topics match \`${name}'.  Try \`help help' or \`man -k ${name}' or \`info ${name}'.`, 'bad-argument', name)
}

/** Starts a nested interactive shell; `exit` returns to the previous one. */
export function openShell(c: Ctx, user: string, kind: Session['kind'], login: boolean): number {
  if (c.m.sessions.length >= LIMITS.sessions) return c.fail('too many nested shells in this simulator', 'limit')
  c.m.openSession(user, kind, login)
  return 0
}
