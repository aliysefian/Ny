import { FsError } from '../fs'
import { EXECUTABLE_MARK } from '../machine'
import type { CommandDef, Ctx, Gen } from '../types'
import { collate, issueKind, own } from '../util'

const NAME = /^[A-Za-z_]\w*$/
const escapes = (s: string) =>
  s.replace(/\\(n|t|r|a|\\|e|033|0?[0-7]{1,3})/g, (all, k: string) => ({ n: '\n', t: '\t', r: '', a: '', '\\': '\\', e: '\u001b', '033': '\u001b' })[k] ?? (/^[0-7]+$/.test(k) ? String.fromCharCode(parseInt(k, 8)) : all))

/** Where a name leads, in the words of `type`. */
function describe(c: Ctx, name: string): { text: string; path?: string } | null {
  const alias = own(c.session.aliases, name)
  if (alias !== undefined) return { text: `${name} is aliased to \`${alias}'` }
  const r = c.m.resolveCommand(name, c.session, c.cred)
  if (r.def?.builtin) return { text: `${name} is a shell builtin` }
  return r.path ? { text: `${name} is ${r.path}`, path: r.path } : null
}

const environment = (c: Ctx) =>
  Object.entries(c.env)
    .sort(([a], [b]) => collate(a, b))
    .map(([k, v]) => `${k}=${v}\n`)
    .join('')

function runTest(c: Ctx): number {
  const args = [...c.args]
  if (c.def.name === '[' && args.pop() !== ']') return c.fail("missing `]'", 'syntax', ']', 2)
  let negate = false
  if (args[0] === '!') {
    negate = true
    args.shift()
  }
  const [a, op, b] = args
  let result: boolean
  if (args.length === 0) result = false
  else if (args.length === 1) result = a !== ''
  else if (args.length === 2) {
    const node = op === undefined ? null : (() => {
      try {
        return c.m.fs.find(op, c.a)
      } catch {
        return null
      }
    })()
    if (a === '-z') result = op === ''
    else if (a === '-n') result = op !== ''
    else if (a === '-e') result = !!node
    else if (a === '-f') result = node?.type === 'file'
    else if (a === '-d') result = node?.type === 'directory'
    else if (a === '-s') result = !!node && c.m.fs.sizeOf(node) > 0
    else return c.fail(`${a}: unary operator expected`, 'bad-argument', a, 2)
  } else if (op === '=' || op === '==') result = a === b
  else if (op === '!=') result = a !== b
  else {
    const [x, y] = [Number(a), Number(b)]
    const cmp: Record<string, boolean> = { '-eq': x === y, '-ne': x !== y, '-lt': x < y, '-le': x <= y, '-gt': x > y, '-ge': x >= y }
    if (cmp[op!] === undefined) return c.fail(`${op}: binary operator expected`, 'bad-argument', op, 2)
    if (Number.isNaN(x) || Number.isNaN(y)) return c.fail(`${Number.isNaN(x) ? a : b}: integer expression expected`, 'bad-argument', a, 2)
    result = cmp[op!]!
  }
  return result !== negate ? 0 : 1
}

export const shellCommands: CommandDef[] = [
  {
    name: 'echo',
    summary: 'Write arguments to the standard output',
    usage: ['echo [-neE] [arg ...]'],
    raw: true,
    builtin: true,
    options: [
      { flags: '-n', en: 'do not append a newline', fa: 'در پایان به خط بعد نمی‌رود.' },
      { flags: '-e', en: 'enable interpretation of backslash escapes such as \\n and \\t', fa: 'نشانه‌هایی مثل \\n (خط تازه) را تفسیر می‌کند.' },
    ],
    category: 'shell',
    level: 'beginner',
    module: 'm01',
    fa: { title: 'چاپ متن', desc: 'متنی را که می‌دهی روی صفحه چاپ می‌کند. با > می‌شود همان متن را در فایل نوشت و با $ مقدار یک متغیر را دید.' },
    examples: [
      { cmd: 'echo "Hello Linux"', fa: 'چاپ یک متن' },
      { cmd: 'echo $HOME', fa: 'نمایش مقدار متغیر HOME' },
      { cmd: 'echo "Hello" > hello.txt', fa: 'نوشتن متن در فایل' },
    ],
    mistakes: [
      { wrong: "echo '$HOME'", fa: 'داخل نقل‌قول تکی متغیرها باز نمی‌شوند؛ از نقل‌قول دوتایی استفاده کن.' },
      { wrong: 'echo "new" > notes.txt', fa: 'علامت > محتوای قبلی را پاک می‌کند؛ برای اضافه کردن >> بنویس.' },
    ],
    related: ['cat', 'printf', 'tee'],
    run: (c) => {
      const args = [...c.args]
      let newline = true
      let interpret = false
      while (args[0] && /^-[neE]+$/.test(args[0])) {
        const o = args.shift()!
        if (o.includes('n')) newline = false
        if (o.includes('e')) interpret = true
      }
      const text = args.join(' ')
      c.out((interpret ? escapes(text) : text) + (newline ? '\n' : ''))
    },
  },
  {
    name: 'printf',
    summary: 'Format and print ARGUMENTS under control of the FORMAT',
    usage: ['printf format [arguments]'],
    raw: true,
    builtin: true,
    description: 'Supports %s, %d, %% and widths such as %-10s, plus \\n and \\t.',
    category: 'shell',
    level: 'advanced',
    module: 'm11',
    fa: { title: 'چاپ با قالب', desc: 'متن را با قالب دلخواه چاپ می‌کند؛ %s جای متن و %d جای عدد است. برخلاف echo خودش به خط بعد نمی‌رود.' },
    examples: [{ cmd: 'printf "%s: %d\\n" Ali 18', fa: 'چاپ نام و عدد' }],
    mistakes: [{ wrong: 'printf "hello"', fa: 'برای رفتن به خط بعد \\n را در پایان بنویس.' }],
    related: ['echo'],
    run: (c) => {
      const [format, ...rest] = c.args
      if (format === undefined) {
        c.err('printf: usage: printf format [arguments]\n')
        c.issue('missing-operand')
        return 2
      }
      const args = [...rest]
      const count = [...format.matchAll(/%(?!%)/g)].length
      do {
        c.out(
          escapes(format).replace(/%(-?)(\d{0,3})([sd%])/g, (_, left: string, width: string, kind: string) => {
            if (kind === '%') return '%'
            const v = args.shift() ?? (kind === 'd' ? '0' : '')
            const text = kind === 'd' ? String(parseInt(v, 10) || 0) : v
            return left ? text.padEnd(Number(width)) : text.padStart(Number(width))
          }),
        )
      } while (count > 0 && args.length)
    },
  },
  {
    name: 'alias',
    summary: 'Define or display aliases',
    usage: ["alias [name[='value'] ... ]"],
    raw: true,
    builtin: true,
    category: 'shell',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'ساخت نام کوتاه برای دستور', desc: 'برای یک دستور بلند نام کوتاه می‌سازد. فقط تا پایان همین نشست می‌ماند؛ برای ماندگاری آن را در فایل ‎.bashrc بنویس.' },
    examples: [{ cmd: "alias ll='ls -la'", fa: 'از این پس ll یعنی ls -la' }, { cmd: 'alias', fa: 'دیدن همهٔ نام‌های کوتاه' }],
    mistakes: [{ wrong: "alias ll = 'ls -la'", fa: 'دور علامت = نباید فاصله باشد.' }],
    related: ['unalias', 'type'],
    run: (c) => {
      const { aliases } = c.session
      const show = (n: string) => c.out(`alias ${n}='${aliases[n]!.replace(/'/g, "'\\''")}'\n`)
      if (!c.args.length) return Object.keys(aliases).sort(collate).forEach(show)
      let code = 0
      for (const a of c.args) {
        const eq = a.indexOf('=')
        if (eq > 0) {
          const name = a.slice(0, eq)
          if (/[\s/$`"'\\|&;()<>]/.test(name)) code = c.fail(`\`${name}': invalid alias name`, 'bad-argument', name)
          else if (Object.keys(aliases).length < 200) aliases[name] = a.slice(eq + 1)
        } else if (Object.hasOwn(aliases, a)) show(a)
        else code = c.fail(`${a}: not found`, 'bad-argument', a)
      }
      return code
    },
  },
  {
    name: 'unalias',
    summary: 'Remove each NAME from the list of defined aliases',
    usage: ['unalias [-a] name [name ...]'],
    options: [{ flags: '-a', en: 'remove all alias definitions', fa: 'همهٔ نام‌های کوتاه را حذف می‌کند.' }],
    builtin: true,
    category: 'shell',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'حذف نام کوتاه', desc: 'نام کوتاهی را که با alias ساخته‌ای حذف می‌کند.' },
    examples: [{ cmd: 'unalias ll', fa: 'حذف ll' }],
    mistakes: [{ wrong: 'unalias', fa: 'نام را هم بنویس یا برای همه -a.' }],
    related: ['alias'],
    run: (c) => {
      if (c.o.has('a')) {
        c.session.aliases = {}
        return
      }
      if (!c.args.length) {
        c.err('unalias: usage: unalias [-a] name [name ...]\n')
        c.issue('missing-operand')
        return 2
      }
      let code = 0
      for (const n of c.args) {
        if (Object.hasOwn(c.session.aliases, n)) delete c.session.aliases[n]
        else code = c.fail(`${n}: not found`, 'bad-argument', n)
      }
      return code
    },
  },
  {
    name: 'export',
    summary: 'Set export attribute for shell variables',
    usage: ['export [name[=value] ...]'],
    raw: true,
    builtin: true,
    category: 'shell',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'متغیر محیطی', desc: 'یک متغیر می‌سازد که برنامه‌هایی که از این پوسته اجرا می‌شوند هم آن را می‌بینند. بدون export، متغیر فقط داخل همین پوسته است.' },
    examples: [{ cmd: 'export SCHOOL=honarestan', fa: 'ساخت متغیر محیطی' }, { cmd: 'echo $SCHOOL', fa: 'دیدن مقدار' }],
    mistakes: [{ wrong: 'export NAME = Ali', fa: 'دور = فاصله نگذار.' }, { wrong: 'export $NAME', fa: 'هنگام تعریف، علامت $ نمی‌خواهد.' }],
    related: ['env', 'printenv', 'unset', 'echo'],
    run: (c) => {
      const s = c.session
      if (!c.args.length || c.args[0] === '-p') return c.out([...s.exported].sort(collate).map((k) => `declare -x ${k}="${own(s.env, k) ?? ''}"\n`).join(''))
      let code = 0
      for (const a of c.args) {
        const eq = a.indexOf('=')
        const name = eq < 0 ? a : a.slice(0, eq)
        if (!NAME.test(name)) {
          code = c.fail(`\`${a}': not a valid identifier`, 'bad-argument', a)
          continue
        }
        if (eq >= 0) s.env[name] = a.slice(eq + 1)
        if (!s.exported.includes(name)) s.exported.push(name)
      }
      return code
    },
  },
  {
    name: 'unset',
    summary: 'Unset values and attributes of shell variables',
    usage: ['unset [name ...]'],
    builtin: true,
    category: 'shell',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'حذف متغیر', desc: 'یک متغیر را حذف می‌کند.' },
    examples: [{ cmd: 'unset SCHOOL', fa: 'حذف متغیر SCHOOL' }],
    mistakes: [{ wrong: 'unset $SCHOOL', fa: 'نام متغیر را بدون $ بنویس.' }],
    related: ['export', 'env'],
    run: (c) => {
      for (const n of c.args) {
        delete c.session.env[n]
        c.session.exported = c.session.exported.filter((x) => x !== n)
      }
    },
  },
  {
    name: 'env',
    summary: 'Run a program in a modified environment, or print the environment',
    usage: ['env [NAME=VALUE]... [COMMAND [ARG]...]'],
    raw: true,
    category: 'shell',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'نمایش متغیرهای محیطی', desc: 'همهٔ متغیرهای محیطی را نشان می‌دهد؛ مثل HOME (پوشهٔ خانه) و PATH (جاهایی که پوسته دنبال برنامه‌ها می‌گردد).' },
    examples: [{ cmd: 'env', fa: 'همهٔ متغیرها' }, { cmd: 'env | grep HOME', fa: 'پیدا کردن یک متغیر' }],
    mistakes: [{ wrong: 'env HOME', fa: 'برای دیدن یک متغیر از printenv HOME یا echo $HOME استفاده کن.' }],
    related: ['printenv', 'export', 'echo'],
    *run(c): Gen<number> {
      const args = [...c.args]
      const extra: Record<string, string> = {}
      while (args[0] && /^[A-Za-z_]\w*=/.test(args[0])) {
        const a = args.shift()!
        extra[a.slice(0, a.indexOf('='))] = a.slice(a.indexOf('=') + 1)
      }
      if (args.length) return yield* c.m.runArgv(args, { io: { stdin: c.stdin, out: { write: c.out, tty: c.tty }, err: { write: c.err, tty: true } }, session: c.session, cred: c.cred, env: { ...c.env, ...extra }, via: 'env' })
      c.out(environment({ ...c, env: { ...c.env, ...extra } }))
      return 0
    },
  },
  {
    name: 'printenv',
    summary: 'Print all or part of environment',
    usage: ['printenv [VARIABLE]...'],
    category: 'shell',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'مقدار یک متغیر محیطی', desc: 'مقدار متغیر محیطی گفته‌شده، یا همهٔ آن‌ها را چاپ می‌کند.' },
    examples: [{ cmd: 'printenv HOME', fa: 'مقدار HOME' }],
    mistakes: [{ wrong: 'printenv $HOME', fa: 'نام متغیر را بدون $ بنویس.' }],
    related: ['env', 'export'],
    run: (c) => {
      if (!c.args.length) return c.out(environment(c))
      let code = 0
      for (const n of c.args) {
        if (!Object.hasOwn(c.env, n)) code = 1
        else c.out(`${c.env[n]}\n`)
      }
      return code
    },
  },
  {
    name: 'type',
    summary: 'Display information about command type',
    usage: ['type name [name ...]'],
    builtin: true,
    category: 'shell',
    level: 'intermediate',
    module: 'm08',
    fa: { title: 'این دستور از چه نوعی است؟', desc: 'می‌گوید یک نام، دستور داخلی پوسته است، نام کوتاه (alias) است یا یک برنامه روی دیسک.' },
    examples: [{ cmd: 'type cd', fa: 'cd داخلی است' }, { cmd: 'type ls', fa: 'ls یک نام کوتاه یا برنامه است' }],
    mistakes: [{ wrong: 'type', fa: 'نام دستور را هم بنویس.' }],
    related: ['which', 'help', 'alias'],
    run: (c) => {
      let code = 0
      for (const n of c.args) {
        const d = describe(c, n)
        if (d) c.out(`${d.text}\n`)
        else code = c.fail(`${n}: not found`, 'bad-argument', n)
      }
      return code
    },
  },
  {
    name: 'which',
    summary: 'Locate a command',
    usage: ['which NAME...'],
    category: 'shell',
    level: 'intermediate',
    module: 'm08',
    fa: { title: 'برنامه کجاست؟', desc: 'مسیر فایل اجرایی یک دستور را نشان می‌دهد. دستورهای داخلی مثل cd فایل ندارند و چیزی چاپ نمی‌شود.' },
    examples: [{ cmd: 'which ls', fa: 'مسیر برنامهٔ ls' }],
    mistakes: [{ wrong: 'which cd', fa: 'cd داخل خود پوسته است؛ type cd را امتحان کن.' }],
    related: ['type', 'find'],
    run: (c) => {
      let code = c.args.length ? 0 : 1
      for (const n of c.args) {
        const r = c.m.resolveCommand(n, c.session, c.cred, false)
        if (r.path) c.out(`${r.path}\n`)
        else code = 1
      }
      return code
    },
  },
  {
    name: 'source',
    summary: 'Execute commands from a file in the current shell',
    usage: ['source filename'],
    builtin: true,
    category: 'shell',
    level: 'advanced',
    module: 'm11',
    fa: { title: 'اجرای فایل در همین پوسته', desc: 'دستورهای یک فایل را در همین پوسته اجرا می‌کند؛ مثلاً برای اعمال تغییرهای ‎.bashrc بدون باز کردن ترمینال تازه.' },
    examples: [{ cmd: 'source ~/.bashrc', fa: 'اعمال دوبارهٔ تنظیمات پوسته' }],
    mistakes: [{ wrong: 'bash ~/.bashrc', fa: 'در پوستهٔ جدا اجرا می‌شود و روی این پوسته اثری ندارد.' }],
    related: ['bash', 'alias', 'export'],
    *run(c): Gen<number> {
      if (!c.args[0]) return c.fail('filename argument required\nsource: usage: source filename [arguments]', 'missing-operand', undefined, 2)
      let text: string
      try {
        text = c.m.fs.read(c.args[0], c.a)
      } catch (e) {
        if (!(e instanceof FsError)) throw e
        return c.fail(`${c.args[0]}: ${e.message}`, issueKind(e.code), c.args[0])
      }
      if (text.startsWith(EXECUTABLE_MARK)) return c.fail(`${c.args[0]}: cannot execute binary file`, 'bad-argument', c.args[0], 126)
      return yield* c.m.runText(text, c.session, c.cred, { stdin: c.stdin, out: { write: c.out, tty: c.tty }, err: { write: c.err, tty: true } })
    },
  },
  {
    name: 'test',
    summary: 'Evaluate conditional expression',
    usage: ['test [expr]'],
    raw: true,
    builtin: true,
    description: 'Exits with 0 (true) or 1 (false). Supports -e -f -d -s -z -n, = != and -eq -ne -lt -le -gt -ge.',
    category: 'shell',
    level: 'advanced',
    module: 'm11',
    fa: { title: 'بررسی یک شرط', desc: 'شرطی را بررسی می‌کند و نتیجه را در کد خروج می‌گذارد: ۰ یعنی درست و ۱ یعنی نادرست. معمولاً با && استفاده می‌شود.' },
    examples: [{ cmd: 'test -f notes.txt && echo yes', fa: 'اگر فایل وجود دارد بنویس yes' }],
    mistakes: [{ wrong: 'test 5 > 3', fa: 'علامت > یعنی نوشتن در فایل! برای عدد -gt بنویس: test 5 -gt 3' }],
    related: ['true', 'false'],
    run: runTest,
  },
  {
    name: 'true',
    summary: 'Return a successful result',
    usage: ['true'],
    raw: true,
    builtin: true,
    category: 'shell',
    level: 'advanced',
    module: 'm11',
    fa: { title: 'همیشه موفق', desc: 'هیچ کاری نمی‌کند و همیشه با کد خروج ۰ (موفق) تمام می‌شود؛ برای تمرین && و || خوب است.' },
    examples: [{ cmd: 'true && echo ok', fa: 'چون موفق است ok چاپ می‌شود' }],
    mistakes: [{ wrong: 'True', fa: 'حرف کوچک.' }],
    related: ['false', 'test'],
    run: () => 0,
  },
  {
    name: 'false',
    summary: 'Return an unsuccessful result',
    usage: ['false'],
    raw: true,
    builtin: true,
    category: 'shell',
    level: 'advanced',
    module: 'm11',
    fa: { title: 'همیشه ناموفق', desc: 'هیچ کاری نمی‌کند و همیشه با کد خروج ۱ (ناموفق) تمام می‌شود.' },
    examples: [{ cmd: 'false || echo failed', fa: 'چون ناموفق است failed چاپ می‌شود' }],
    mistakes: [{ wrong: 'false && echo ok', fa: 'بعد از شکست، دستور بعد از && اجرا نمی‌شود.' }],
    related: ['true', 'test'],
    run: () => 1,
  },
]
