import { openShell } from './session'
import { FsError } from '../fs'
import { EXECUTABLE_MARK } from '../machine'
import { TOTAL_MEMORY, type Process } from '../processes'
import type { CommandDef, Ctx, Gen, VNode } from '../types'
import { attempt, DAYS, humanSize, issueKind, MONTHS, operands, pad, zone } from '../util'

const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function formatDate(d: Date, format: string): string {
  const h12 = d.getHours() % 12 || 12
  const map: Record<string, () => string> = {
    Y: () => String(d.getFullYear()), y: () => pad(d.getFullYear() % 100), m: () => pad(d.getMonth() + 1), d: () => pad(d.getDate()), e: () => String(d.getDate()).padStart(2),
    H: () => pad(d.getHours()), I: () => pad(h12), M: () => pad(d.getMinutes()), S: () => pad(d.getSeconds()), p: () => (d.getHours() < 12 ? 'AM' : 'PM'),
    a: () => DAYS[d.getDay()]!, A: () => LONG_DAYS[d.getDay()]!, b: () => MONTHS[d.getMonth()]!, B: () => LONG_MONTHS[d.getMonth()]!,
    F: () => formatDate(d, '%Y-%m-%d'), T: () => formatDate(d, '%H:%M:%S'), R: () => formatDate(d, '%H:%M'), D: () => formatDate(d, '%m/%d/%y'),
    s: () => String(Math.floor(d.getTime() / 1000)), Z: () => zone(d), z: () => zone(d), j: () => pad(Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / 86_400_000) + 1, 3),
    u: () => String(d.getDay() || 7), n: () => '\n', t: () => '\t', '%': () => '%',
  }
  return format.replace(/%([a-zA-Z%])/g, (all, k: string) => map[k]?.() ?? all)
}

function monthRows(year: number, month: number, today: Date | null, tty: boolean): string[] {
  const title = `${LONG_MONTHS[month]} ${year}`
  const rows = [title.padStart(Math.floor((20 + title.length) / 2)).padEnd(20), 'Su Mo Tu We Th Fr Sa']
  const first = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  let row = Array<string>(first).fill('  ')
  for (let d = 1; d <= days; d++) {
    const text = String(d).padStart(2)
    row.push(tty && today && d === today.getDate() ? `\u001b[7m${text}\u001b[0m` : text)
    if (row.length === 7 || d === days) {
      rows.push(row.join(' ') + '   '.repeat(7 - row.length))
      row = []
    }
  }
  return rows
}

const uptimeText = (c: Ctx) => {
  const now = new Date(c.m.now())
  const minutes = Math.floor((c.m.now() - c.m.bootedAt) / 60_000)
  const days = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const up = `${days ? `${days} day${days > 1 ? 's' : ''}, ` : ''}${h ? `${h}:${pad(minutes % 60)}` : `${minutes % 60} min`}`
  const load = c.m.procs.load
  return ` ${formatDate(now, '%T')} up ${up},  1 user,  load average: ${[load + 0.04, load * 0.8 + 0.06, load * 0.5 + 0.05].map((n) => n.toFixed(2)).join(', ')}`
}

/* ------------------------------------------------------------- processes */
const procTime = (p: Process, now: number) => {
  const s = Math.floor(((now - p.startedAt) / 1000) * (p.cpu / 100))
  return { ps: `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`, aux: `${Math.floor(s / 60)}:${pad(s % 60)}` }
}
const withSelf = (c: Ctx): Process[] => {
  c.m.procs.sweep(c.m.now())
  return [...c.m.procs.list, { pid: c.m.procs.next + 1, ppid: 1344, user: c.cred.name, command: c.argv.join(' '), cpu: 0, rss: 3300, startedAt: c.m.now(), tty: 'pts/0' }]
}
const shortName = (p: Process) => p.command.replace(/^-/, '').split(' ')[0]!.split('/').pop()!.replace(/:$/, '')

function runPs(c: Ctx): number {
  const args = c.args.join('').replace(/-/g, '')
  if (!/^[aAeuxfw]*$/.test(args)) {
    c.err("error: unsupported option\n\nUsage:\n ps [aux | -e | -ef | -u]\n")
    c.issue('bad-option', c.args[0])
    return 1
  }
  const now = c.m.now()
  const started = (p: Process) => {
    const d = new Date(p.startedAt)
    return now - p.startedAt > 86_400_000 ? `${MONTHS[d.getMonth()]}${pad(d.getDate())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  const all = withSelf(c)
  const bsd = args.includes('u') || (args.includes('a') && args.includes('x'))
  const every = args.includes('e') || args.includes('A') || args.includes('x')
  const list = every ? all : all.filter((p) => p.tty === 'pts/0')
  if (bsd) {
    c.out('USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n')
    for (const p of list)
      c.out(`${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${p.cpu.toFixed(1).padStart(4)} ${((p.rss / TOTAL_MEMORY) * 100).toFixed(1).padStart(4)} ${String(p.rss * 3).padStart(6)} ${String(p.rss).padStart(5)} ${p.tty.padEnd(8)} ${(p.cpu > 5 ? 'R' : 'S').padEnd(4)} ${started(p)} ${procTime(p, now).aux.padStart(6)} ${p.command}\n`)
  } else if (args.includes('f')) {
    c.out('UID          PID    PPID  C STIME TTY          TIME CMD\n')
    for (const p of list) c.out(`${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${String(p.ppid).padStart(7)} ${String(Math.round(p.cpu)).padStart(2)} ${started(p)} ${p.tty.padEnd(8)} ${procTime(p, now).ps} ${p.command}\n`)
  } else {
    c.out('    PID TTY          TIME CMD\n')
    for (const p of list) c.out(`${String(p.pid).padStart(7)} ${p.tty.padEnd(8)} ${procTime(p, now).ps} ${shortName(p)}\n`)
  }
  return 0
}

function topScreen(c: Ctx): string {
  const list = withSelf(c).sort((a, b) => b.cpu - a.cpu || b.rss - a.rss)
  const mib = (k: number) => (k / 1024).toFixed(1).padStart(8)
  const used = c.m.procs.usedMemory
  const cpu = Math.min(99, list.reduce((s, p) => s + p.cpu, 0) + 0.7)
  const running = list.filter((p) => p.cpu > 5).length || 1
  const rows = list.slice(0, 16).map((p) => `${String(p.pid).padStart(7)} ${p.user.slice(0, 8).padEnd(9)} 20   0 ${String(p.rss * 3).padStart(8)} ${String(p.rss).padStart(6)} ${p.cpu > 5 ? 'R' : 'S'} ${p.cpu.toFixed(1).padStart(5)} ${((p.rss / TOTAL_MEMORY) * 100).toFixed(1).padStart(5)} ${procTime(p, c.m.now()).aux.padStart(7)} ${shortName(p)}`)
  return [
    `top -${uptimeText(c)}`,
    `Tasks: ${String(list.length).padStart(3)} total, ${String(running).padStart(3)} running, ${String(list.length - running).padStart(3)} sleeping,   0 stopped,   0 zombie`,
    `%Cpu(s): ${cpu.toFixed(1).padStart(4)} us,  0.3 sy,  0.0 ni, ${(99.7 - cpu).toFixed(1).padStart(4)} id`,
    `MiB Mem : ${mib(TOTAL_MEMORY)} total, ${mib(TOTAL_MEMORY - used)} free, ${mib(used)} used`,
    '',
    `\u001b[7m    PID USER      PR  NI     VIRT    RES S  %CPU  %MEM   TIME+ COMMAND\u001b[0m`,
    ...rows,
    '',
  ].join('\n')
}

const SIGNALS: Record<string, number> = { HUP: 1, INT: 2, QUIT: 3, KILL: 9, TERM: 15 }
function signalOf(text: string): number | null {
  if (/^\d+$/.test(text)) return Number(text) <= 64 ? Number(text) : null
  return SIGNALS[text.toUpperCase().replace(/^SIG/, '')] ?? null
}
/** Delivers a signal. Returns an error text or null. */
function signal(c: Ctx, p: Process, sig: number): string | null {
  if (c.cred.uid !== 0 && p.user !== c.cred.name) return 'Operation not permitted'
  if (sig === 0 || p.pid <= 2) return null
  // The login shell ignores polite signals; a stubborn process does too.
  if (sig !== 9 && (p.stubborn || p.pid === 1344)) return null
  if (p.pid === 1344) return 'the login shell of this simulator cannot be killed; use exit'
  c.m.procs.remove(p.pid)
  return null
}

function takeSignal(c: Ctx, args: string[]): number | null {
  let sig = 15
  while (args[0]?.startsWith('-') && args[0].length > 1) {
    const o = args.shift()!
    const text = o === '-s' || o === '-n' ? (args.shift() ?? '') : o.slice(1)
    const n = signalOf(text)
    if (n === null) {
      c.fail(`${text}: invalid signal specification`, 'bad-argument', text)
      return null
    }
    sig = n
  }
  return sig
}

/* ------------------------------------------------------------------ disk */
const DISK_KB = 20 * 1024 * 1024
const DISK_BASE_KB = 6_840_000

function runDf(c: Ctx): number {
  const h = c.o.has('h')
  const size = (kb: number) => (h ? humanSize(kb * 1024) : String(kb))
  const used = DISK_BASE_KB + Math.ceil(c.m.fs.treeSize(c.m.fs.root) / 1024)
  const rows = [
    ['tmpfs', 402_000, 1_340, '/run'],
    ['/dev/vda1', DISK_KB, used, '/'],
    ['tmpfs', 2_010_000, 0, '/dev/shm'],
    ['/dev/vda15', 106_800, 6_200, '/boot/efi'],
  ] as const
  let picked: readonly (typeof rows)[number][] = rows
  if (c.args.length) {
    if (!attempt(c, c.args[0]!, c.args[0]!, () => c.m.fs.stat(c.args[0]!, c.a))) return 1
    picked = [rows[1]]
  }
  c.out(h ? 'Filesystem      Size  Used Avail Use% Mounted on\n' : 'Filesystem     1K-blocks    Used Available Use% Mounted on\n')
  for (const [name, total, u, mount] of picked) {
    const cols = h ? [5, 5, 5] : [9, 7, 9]
    c.out(`${name.padEnd(h ? 15 : 14)} ${size(total).padStart(cols[0]!)} ${size(u).padStart(cols[1]!)} ${size(total - u).padStart(cols[2]!)} ${`${Math.ceil((u / total) * 100)}%`.padStart(4)} ${mount}\n`)
  }
  return 0
}

function runDu(c: Ctx): number {
  const { fs } = c.m
  const show = (bytes: number) => (c.o.has('h') ? humanSize(bytes) : String(bytes / 1024))
  const depth = c.o.has('s') ? 0 : Number(c.o.get('d') ?? Infinity)
  if (Number.isNaN(depth)) return c.fail(`invalid maximum depth ‘${c.o.get('d')}’`, 'bad-argument', c.o.get('d'))
  let code = 0
  const walk = (n: VNode, label: string, level: number): number => {
    let sum = fs.diskSize(n)
    if (n.type === 'directory') {
      let children: VNode[] = []
      if (!attempt(c, `cannot read directory '${label}'`, label, () => (children = fs.list(n, c.a)))) code = 1
      for (const ch of children) sum += walk(ch, `${label.replace(/\/$/, '')}/${ch.name}`, level + 1)
    }
    if (level <= depth && (level === 0 || n.type === 'directory' || c.o.has('a'))) c.out(`${show(sum)}\t${label}\n`)
    return sum
  }
  let total = 0
  for (const p of c.args.length ? c.args : ['.']) {
    let node: VNode | undefined
    if (attempt(c, `cannot access '${p}'`, p, () => (node = fs.stat(p, c.a)))) total += walk(node!, p, 0)
    else code = 1
  }
  if (c.o.has('c')) c.out(`${show(total)}\ttotal\n`)
  return code
}

export const systemCommands: CommandDef[] = [
  {
    name: 'date',
    summary: 'Print the system date and time',
    usage: ['date [+FORMAT]'],
    description: 'FORMAT controls the output: %Y year, %m month, %d day, %H hour, %M minute, %S second, %F = %Y-%m-%d, %T = %H:%M:%S.',
    category: 'system',
    level: 'beginner',
    module: 'm01',
    dir: '/bin',
    fa: { title: 'تاریخ و ساعت', desc: 'تاریخ و ساعت سیستم را نشان می‌دهد. با + می‌توانی قالب خروجی را تعیین کنی.' },
    examples: [{ cmd: 'date', fa: 'تاریخ و ساعت کامل' }, { cmd: 'date +%F', fa: 'فقط تاریخ به شکل 2026-01-31' }],
    mistakes: [{ wrong: 'date %F', fa: 'علامت + پیش از قالب لازم است: date +%F' }],
    related: ['cal', 'uptime'],
    run: (c) => {
      const now = new Date(c.m.now())
      const a = c.args[0]
      if (a === undefined) return c.out(`${formatDate(now, '%a %b %e %T %Z %Y')}\n`)
      if (!a.startsWith('+')) return c.fail(`invalid date ‘${a}’`, 'bad-argument', a)
      c.out(`${formatDate(now, a.slice(1))}\n`)
    },
  },
  {
    name: 'cal',
    summary: 'Display a calendar',
    usage: ['cal [[month] year]'],
    category: 'system',
    level: 'beginner',
    module: 'm01',
    fa: { title: 'تقویم میلادی', desc: 'تقویم ماه جاری یا یک ماه و سال دلخواه را به میلادی نشان می‌دهد.' },
    examples: [{ cmd: 'cal', fa: 'ماه جاری' }, { cmd: 'cal 3 2027', fa: 'ماه مارس ۲۰۲۷' }],
    mistakes: [{ wrong: 'cal 1405', fa: 'سال میلادی است؛ cal 1405 تقویم سال ۱۴۰۵ میلادی را نشان می‌دهد!' }],
    related: ['date'],
    run: (c) => {
      const now = new Date(c.m.now())
      const n = c.args.map(Number)
      if (c.args.length > 2 || n.some((x) => !Number.isInteger(x) || x < 1)) return c.fail(`not a valid argument: ${c.args.join(' ')}`, 'bad-argument', c.args.join(' '))
      if (n.length === 2 && n[0]! > 12) return c.fail(`${n[0]} is neither a month number (1..12) nor a name`, 'bad-argument', String(n[0]))
      const year = n.at(-1) ?? now.getFullYear()
      if (year > 9999) return c.fail(`year '${year}' not in range 1..9999`, 'bad-argument', String(year))
      const same = (m: number) => (m === now.getMonth() && year === now.getFullYear() ? now : null)
      if (n.length !== 1) {
        const month = n.length === 2 ? n[0]! - 1 : now.getMonth()
        return c.out(`${monthRows(year, month, same(month), c.tty).join('\n')}\n`)
      }
      c.out(`${String(year).padStart(34)}\n`)
      for (let q = 0; q < 12; q += 3) {
        const blocks = [0, 1, 2].map((i) => monthRows(year, q + i, same(q + i), c.tty).map((r, k) => (k === 0 ? r.replace(` ${year}`, '     ') : r)))
        for (let r = 0; r < 8; r++) c.out(`${blocks.map((b) => b[r] ?? ' '.repeat(20)).join('  ').trimEnd()}\n`)
      }
    },
  },
  {
    name: 'uname',
    summary: 'Print certain system information',
    usage: ['uname [OPTION]...'],
    options: [
      { flags: '-a, --all', en: 'print all information', fa: 'همهٔ اطلاعات.' },
      { flags: '-s, --kernel-name', en: 'print the kernel name', fa: 'نام هسته.' },
      { flags: '-n, --nodename', en: 'print the network node hostname', fa: 'نام رایانه در شبکه.' },
      { flags: '-r, --kernel-release', en: 'print the kernel release', fa: 'نسخهٔ هسته.' },
      { flags: '-m, --machine', en: 'print the machine hardware name', fa: 'معماری پردازنده.' },
      { flags: '-o, --operating-system', en: 'print the operating system', fa: 'نام سیستم‌عامل.' },
    ],
    category: 'system',
    level: 'beginner',
    module: 'm02',
    dir: '/bin',
    fa: { title: 'اطلاعات هستهٔ سیستم', desc: 'نام و نسخهٔ هستهٔ لینوکس و معماری پردازنده را نشان می‌دهد. این مقدارها در این آزمایشگاه شبیه‌سازی شده‌اند.' },
    examples: [{ cmd: 'uname -a', fa: 'همهٔ اطلاعات' }, { cmd: 'uname -r', fa: 'فقط نسخهٔ هسته' }],
    mistakes: [{ wrong: 'uname a', fa: 'گزینه با خط تیره شروع می‌شود: uname -a' }],
    related: ['hostname', 'uptime'],
    run: (c) => {
      if (c.args.length) return c.fail(`extra operand ‘${c.args[0]}’\nTry 'uname --help' for more information.`, 'extra-operand', c.args[0])
      const parts: [string, string][] = [['s', 'Linux'], ['n', c.m.hostname], ['r', '6.8.0-45-generic'], ['v', '#45-Ubuntu SMP (simulated)'], ['m', 'x86_64'], ['o', 'GNU/Linux']]
      const picked = c.o.has('a') ? parts : parts.filter(([k]) => c.o.has(k))
      c.out(`${(picked.length ? picked : [parts[0]!]).map(([, v]) => v).join(' ')}\n`)
    },
  },
  {
    name: 'hostname',
    summary: 'Show or set the system host name',
    usage: ['hostname [-I] [NAME]'],
    options: [{ flags: '-I, --all-ip-addresses', en: 'all addresses for the host', fa: 'نشانی‌های IP این رایانه.' }],
    category: 'network',
    level: 'beginner',
    module: 'm02',
    dir: '/bin',
    fa: { title: 'نام رایانه', desc: 'نام این رایانه را نشان می‌دهد؛ همان نامی که بعد از @ در خط فرمان می‌بینی. تغییر آن به دسترسی مدیر نیاز دارد.' },
    examples: [{ cmd: 'hostname', fa: 'نام رایانه' }, { cmd: 'hostname -I', fa: 'نشانی IP' }],
    mistakes: [{ wrong: 'hostname lab-pc', fa: 'بدون sudo اجازهٔ تغییر نام نداری.' }],
    related: ['uname', 'ip'],
    run: (c) => {
      if (c.o.has('I')) return c.out(c.m.net.interfaces.eth0?.up ? `${c.m.net.interfaces.eth0.ip.split('/')[0]} \n` : '\n')
      const name = c.args[0]
      if (name === undefined) return c.out(`${c.m.hostname}\n`)
      if (c.cred.uid !== 0) return c.fail('you must be root to change the host name', 'permission', name)
      if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/.test(name)) return c.fail('the specified hostname is invalid', 'bad-argument', name)
      c.m.hostname = name
    },
  },
  {
    name: 'uptime',
    summary: 'Tell how long the system has been running',
    usage: ['uptime'],
    category: 'system',
    level: 'beginner',
    module: 'm12',
    fa: { title: 'سیستم چند وقت است روشن است؟', desc: 'ساعت فعلی، مدت روشن بودن سیستم، تعداد کاربران و میانگین بار پردازنده در ۱، ۵ و ۱۵ دقیقهٔ گذشته را نشان می‌دهد (شبیه‌سازی‌شده).' },
    examples: [{ cmd: 'uptime', fa: 'مدت روشن بودن و بار سیستم' }],
    mistakes: [{ wrong: 'up time', fa: 'یک کلمهٔ پیوسته است.' }],
    related: ['top', 'who', 'free'],
    run: (c) => c.out(`${uptimeText(c)}\n`),
  },
  {
    name: 'free',
    summary: 'Display amount of free and used memory in the system',
    usage: ['free [-h | -m]'],
    options: [
      { flags: '-h, --human', en: 'show human-readable output', fa: 'اندازه‌ها با واحد خوانا.' },
      { flags: '-m, --mebi', en: 'show output in mebibytes', fa: 'اندازه‌ها به مبی‌بایت.' },
    ],
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    fa: { title: 'وضعیت حافظهٔ رم', desc: 'مقدار کل، استفاده‌شده و آزاد حافظه را نشان می‌دهد. عددها به رایانهٔ واقعی تو ربطی ندارند و از فرایندهای شبیه‌سازی‌شده حساب می‌شوند.' },
    examples: [{ cmd: 'free -h', fa: 'با واحد خوانا' }],
    mistakes: [{ wrong: 'free -g', fa: 'در این شبیه‌ساز فقط -h و -m پشتیبانی می‌شود.' }],
    related: ['top', 'ps', 'df'],
    run: (c) => {
      const used = c.m.procs.usedMemory
      const cache = 900 * 1024
      const show = (kb: number) => (c.o.has('h') ? humanSize(kb * 1024, kb ? 'i' : '').replace(/^0$/, '0B') : String(c.o.has('m') ? Math.floor(kb / 1024) : kb)).padStart(11)
      c.out(`               total        used        free      shared  buff/cache   available\n`)
      c.out(`Mem:    ${show(TOTAL_MEMORY)} ${show(used)} ${show(TOTAL_MEMORY - used - cache)} ${show(12_400)} ${show(cache)} ${show(TOTAL_MEMORY - used - 60_000)}\n`)
      c.out(`Swap:   ${show(2 * 1024 * 1024)} ${show(0)} ${show(2 * 1024 * 1024)}\n`)
    },
  },
  {
    name: 'df',
    summary: 'Report file system space usage',
    usage: ['df [OPTION]... [FILE]...'],
    options: [{ flags: '-h, --human-readable', en: 'print sizes in powers of 1024 (e.g., 1023M)', fa: 'اندازه‌ها با واحد خوانا.' }],
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    dir: '/bin',
    fa: { title: 'فضای خالی دیسک', desc: 'نشان می‌دهد هر دیسک چقدر فضا دارد و چقدرش پر شده است (شبیه‌سازی‌شده).' },
    examples: [{ cmd: 'df -h', fa: 'با واحد خوانا' }],
    mistakes: [{ wrong: 'df برای اندازهٔ یک پوشه', fa: 'df کل دیسک را نشان می‌دهد؛ برای یک پوشه du بنویس.' }],
    related: ['du', 'free'],
    run: runDf,
  },
  {
    name: 'du',
    summary: 'Estimate file space usage',
    usage: ['du [OPTION]... [FILE]...'],
    options: [
      { flags: '-h, --human-readable', en: 'print sizes in human readable format', fa: 'اندازه‌ها با واحد خوانا.' },
      { flags: '-s, --summarize', en: 'display only a total for each argument', fa: 'فقط مجموع هر پوشه.' },
      { flags: '-a, --all', en: 'write counts for all files, not just directories', fa: 'فایل‌ها را هم نشان می‌دهد.' },
      { flags: '-d, --max-depth=N', en: 'print the total only N or fewer levels deep', fa: 'فقط تا عمق N.' },
      { flags: '-c, --total', en: 'produce a grand total', fa: 'یک جمع کل در پایان.' },
    ],
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    fa: { title: 'حجم پوشه‌ها', desc: 'نشان می‌دهد هر پوشه چقدر از دیسک را گرفته است.' },
    examples: [{ cmd: 'du -sh Documents', fa: 'حجم کل یک پوشه' }, { cmd: 'du -h', fa: 'حجم همهٔ زیرپوشه‌ها' }],
    mistakes: [{ wrong: 'du -sh', fa: 'بدون نام پوشه، حجم پوشهٔ جاری را نشان می‌دهد.' }],
    related: ['df', 'ls'],
    run: runDu,
  },
  {
    name: 'ps',
    summary: 'Report a snapshot of the current processes',
    usage: ['ps [aux | -e | -ef]'],
    raw: true,
    options: [
      { flags: '-e', en: 'select all processes', fa: 'همهٔ فرایندها.' },
      { flags: '-f', en: 'do full-format listing', fa: 'با جزئیات؛ مثل فرایند والد.' },
    ],
    description: 'ps aux shows every process with CPU and memory use. Processes in this lab are simulated.',
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    dir: '/bin',
    fa: { title: 'فهرست فرایندها', desc: 'برنامه‌های در حال اجرا را با شمارهٔ هرکدام (PID) نشان می‌دهد. ps تنها فقط فرایندهای همین ترمینال و ps aux همه را نشان می‌دهد.' },
    examples: [{ cmd: 'ps', fa: 'فرایندهای این ترمینال' }, { cmd: 'ps aux', fa: 'همهٔ فرایندها' }, { cmd: 'ps aux | grep sshd', fa: 'پیدا کردن یک برنامه' }],
    mistakes: [{ wrong: 'ps aux -9', fa: 'ps فقط نشان می‌دهد؛ برای پایان دادن به فرایند kill است.' }],
    related: ['top', 'kill', 'free'],
    run: runPs,
  },
  {
    name: 'top',
    summary: 'Display Linux processes',
    usage: ['top'],
    raw: true,
    description: 'A live view of the simulated processes. Press q to quit.',
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    fa: { title: 'نمای زندهٔ سیستم', desc: 'فرایندها را به ترتیب مصرف پردازنده و به‌صورت زنده نشان می‌دهد. با کلید q خارج شو. عددها شبیه‌سازی شده‌اند.' },
    examples: [{ cmd: 'top', fa: 'نمای زنده؛ خروج با q' }],
    mistakes: [{ wrong: 'exit (داخل top)', fa: 'برای خروج فقط کلید q را بزن.' }],
    related: ['ps', 'kill', 'free'],
    *run(c): Gen<number> {
      if (c.tty) yield { type: 'live', render: () => topScreen(c), interval: 3000 }
      else c.out(topScreen(c))
      return 0
    },
  },
  {
    name: 'kill',
    summary: 'Send a signal to a job',
    usage: ['kill [-s sigspec | -n signum | -sigspec] pid ... or kill -l'],
    raw: true,
    builtin: true,
    options: [
      { flags: '-15', en: 'SIGTERM: ask the process to finish (default)', fa: 'سیگنال TERM: درخواست مؤدبانهٔ پایان (پیش‌فرض).' },
      { flags: '-9', en: 'SIGKILL: end the process immediately', fa: 'سیگنال KILL: پایان فوری و اجباری؛ فقط وقتی حالت عادی جواب نداد.' },
      { flags: '-l', en: 'list the signal names', fa: 'فهرست نام سیگنال‌ها.' },
    ],
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    fa: { title: 'پایان دادن به فرایند', desc: 'به فرایندی با شمارهٔ (PID) گفته‌شده سیگنال می‌فرستد تا تمام شود. شماره را از ps یا top پیدا کن.' },
    examples: [{ cmd: 'kill 2451', fa: 'درخواست پایان فرایند ۲۴۵۱' }, { cmd: 'kill -9 2451', fa: 'پایان اجباری' }],
    mistakes: [{ wrong: 'kill firefox', fa: 'kill شماره می‌خواهد، نه نام. برای نام از killall استفاده کن.' }, { wrong: 'kill 1', fa: 'فرایند شمارهٔ ۱ مال سیستم است و اجازهٔ پایان دادن به آن را نداری.' }],
    related: ['ps', 'top', 'killall'],
    run: (c) => {
      const args = [...c.args]
      if (args[0] === '-l') return c.out(` 1) SIGHUP\t 2) SIGINT\t 3) SIGQUIT\t 9) SIGKILL\t15) SIGTERM\n`)
      const sig = takeSignal(c, args)
      if (sig === null) return 1
      if (!args.length) {
        c.err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n')
        c.issue('missing-operand')
        return 2
      }
      let code = 0
      for (const a of args) {
        const job = /^%(\d+)$/.exec(a)
        if (!job && !/^\d+$/.test(a)) {
          code = c.fail(`${a}: arguments must be process or job IDs`, 'bad-argument', a)
          continue
        }
        c.m.procs.sweep(c.m.now())
        const p = c.m.procs.list.find((x) => (job ? x.job === Number(job[1]) : x.pid === Number(a)))
        if (!p) {
          code = c.fail(job ? `${a}: no such job` : `(${a}) - No such process`, 'bad-argument', a)
          continue
        }
        const error = signal(c, p, sig)
        if (error) code = c.fail(`(${a}) - ${error}`, 'permission', a)
      }
      return code
    },
  },
  {
    name: 'killall',
    summary: 'Kill processes by name',
    usage: ['killall [-SIGNAL] NAME...'],
    raw: true,
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    fa: { title: 'پایان دادن با نام برنامه', desc: 'همهٔ فرایندهایی را که این نام را دارند پایان می‌دهد؛ دیگر لازم نیست شمارهٔ PID را پیدا کنی.' },
    examples: [{ cmd: 'killall sleep', fa: 'پایان همهٔ فرایندهای sleep' }],
    mistakes: [{ wrong: 'killall 2451', fa: 'killall نام می‌خواهد؛ برای شماره از kill استفاده کن.' }],
    related: ['kill', 'ps'],
    run: (c) => {
      const args = [...c.args]
      const sig = takeSignal(c, args)
      if (sig === null) return 1
      if (!args.length) {
        c.err('Usage: killall [-SIGNAL] NAME...\n')
        c.issue('missing-operand')
        return 1
      }
      let code = 0
      for (const name of args) {
        const list = c.m.procs.list.filter((p) => shortName(p) === name)
        if (!list.length) {
          c.err(`${name}: no process found\n`)
          c.issue('bad-argument', name)
          code = 1
        }
        for (const p of list) {
          const e = signal(c, p, sig)
          if (e) {
            c.err(`${name}(${p.pid}): ${e}\n`)
            c.issue('permission', name)
            code = 1
          }
        }
      }
      return code
    },
  },
  {
    name: 'jobs',
    summary: 'Display status of jobs',
    usage: ['jobs [-l]'],
    options: [{ flags: '-l', en: 'lists process IDs in addition to the normal information', fa: 'شمارهٔ فرایند را هم نشان می‌دهد.' }],
    builtin: true,
    category: 'system',
    level: 'advanced',
    module: 'm12',
    fa: { title: 'کارهای پس‌زمینه', desc: 'فرایندهایی را نشان می‌دهد که با & در پس‌زمینه اجرا کرده‌ای.' },
    examples: [{ cmd: 'sleep 60 &', fa: 'اجرای یک کار در پس‌زمینه' }, { cmd: 'jobs', fa: 'دیدن کارهای پس‌زمینه' }],
    mistakes: [{ wrong: 'sleep 60', fa: 'بدون & ترمینال تا پایان کار منتظر می‌ماند.' }],
    related: ['kill', 'sleep', 'ps'],
    run: (c) => {
      c.m.procs.sweep(c.m.now())
      const list = c.m.procs.list.filter((p) => p.job !== undefined)
      list.forEach((p, i) => c.out(`[${p.job}]${i === list.length - 1 ? '+' : i === list.length - 2 ? '-' : ' '} ${c.o.has('l') ? ` ${p.pid}` : ''} Running                 ${p.command} &\n`))
    },
  },
  {
    name: 'sleep',
    summary: 'Delay for a specified amount of time',
    usage: ['sleep NUMBER'],
    category: 'system',
    level: 'intermediate',
    module: 'm12',
    dir: '/bin',
    fa: { title: 'مکث', desc: 'به اندازهٔ گفته‌شده (ثانیه) صبر می‌کند و بعد تمام می‌شود. برای تمرین فرایندها و Ctrl+C مناسب است.' },
    examples: [{ cmd: 'sleep 5', fa: 'پنج ثانیه مکث' }, { cmd: 'sleep 100 &', fa: 'مکث در پس‌زمینه' }],
    mistakes: [{ wrong: 'sleep', fa: 'تعداد ثانیه را هم بنویس.' }],
    related: ['jobs', 'kill'],
    *run(c): Gen<number> {
      const wrong = operands(c, 1)
      if (wrong !== null) return wrong
      const m = /^(\d*\.?\d+)([smh]?)$/.exec(c.args[0]!)
      if (!m) return c.fail(`invalid time interval ‘${c.args[0]}’\nTry 'sleep --help' for more information.`, 'bad-argument', c.args[0])
      yield { type: 'sleep', ms: Math.min(Number(m[1]) * { s: 1, m: 60, h: 3600, '': 1 }[m[2]!]!, 3600) * 1000 }
      return 0
    },
  },
  {
    name: 'bash',
    summary: 'GNU Bourne-Again SHell',
    usage: ['bash [-c COMMAND] [FILE]'],
    description: 'Without arguments starts a nested shell. With FILE runs its commands one after another. Loops, conditions and functions are not supported in this simulator.',
    options: [{ flags: '-c COMMAND', en: 'read commands from COMMAND', fa: 'دستورهای داده‌شده را اجرا می‌کند.' }],
    category: 'shell',
    level: 'advanced',
    module: 'm11',
    dir: '/bin',
    fa: { title: 'اجرای پوسته یا اسکریپت', desc: 'یک پوستهٔ تازه باز می‌کند یا دستورهای داخل یک فایل (اسکریپت) را به ترتیب اجرا می‌کند. حلقه و شرط در این شبیه‌ساز پشتیبانی نمی‌شود.' },
    examples: [{ cmd: 'bash script.sh', fa: 'اجرای اسکریپت بدون نیاز به دسترسی اجرا' }, { cmd: 'bash -c "whoami; pwd"', fa: 'اجرای چند دستور' }],
    mistakes: [{ wrong: './script.sh', fa: 'اگر فایل اجازهٔ اجرا نداشته باشد Permission denied می‌گیری؛ chmod u+x script.sh' }],
    related: ['chmod', 'source'],
    *run(c): Gen<number> {
      const io = { stdin: c.stdin, out: { write: c.out, tty: c.tty }, err: { write: c.err, tty: true } }
      const command = c.o.get('c')
      if (command === undefined && !c.args.length) return openShell(c, c.cred.name, 'bash', false)
      let text = command ?? ''
      if (command === undefined) {
        try {
          text = c.m.fs.read(c.args[0]!, c.a)
        } catch (e) {
          if (!(e instanceof FsError)) throw e
          return c.fail(`${c.args[0]}: ${e.message}`, issueKind(e.code), c.args[0], 127)
        }
        if (text.startsWith(EXECUTABLE_MARK)) return c.fail(`${c.args[0]}: cannot execute binary file`, 'bad-argument', c.args[0], 126)
      }
      const sub = c.m.subshell(c.session)
      Object.assign(sub.env, Object.fromEntries(c.args.map((v, i) => [String(i), v])), { '#': String(Math.max(0, c.args.length - 1)) })
      return yield* c.m.runText(text, sub, c.cred, io)
    },
  },
]
