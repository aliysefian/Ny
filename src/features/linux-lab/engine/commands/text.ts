import { color } from '../ansi'
import { byteLength, FsError, joinPath, normalizePath } from '../fs'
import { compileRegex, RegexError, type Match } from '../regex'
import type { CommandDef, Ctx, Gen, SaveResult, VNode } from '../types'
import { attempt, collate, issueKind, joinLines, operands, readInputs, readStdin, splitLines } from '../util'
import { page } from './session'

/** Shared by head and tail: -n N, -n +N (tail), -c N and headers for several files. */
function* headTail(c: Ctx, cut: (items: string[], n: number, plus: boolean) => string[]): Gen<number> {
  const bytes = c.o.get('c')
  const spec = bytes ?? c.o.get('n') ?? '10'
  const m = /^([+-]?)(\d+)$/.exec(spec)
  if (!m) return c.fail(`invalid number of ${bytes === undefined ? 'lines' : 'bytes'}: ‘${spec}’`, 'bad-argument', spec)
  let code = 0
  const files = c.args.length ? c.args : ['-']
  let first = true
  for (const name of files) {
    let text: string
    if (name === '-') text = yield* readStdin(c)
    else {
      let got: string | undefined
      if (!attempt(c, `cannot open '${name}' for reading`, name, () => (got = c.m.fs.read(name, c.a)))) {
        code = 1
        continue
      }
      text = got!
    }
    if (files.length > 1 && !c.o.has('q')) c.out(`${first ? '' : '\n'}==> ${name === '-' ? 'standard input' : name} <==\n`)
    first = false
    const n = Number(m[2])
    if (bytes !== undefined) c.out(cut([...text], n, m[1] === '+').join(''))
    else {
      const lines = cut(splitLines(text), n, m[1] === '+')
      const whole = joinLines(lines)
      c.out(text.endsWith('\n') || !lines.length ? whole : lines.at(-1) === splitLines(text).at(-1) ? whole.slice(0, -1) : whole)
    }
  }
  return code
}

function badPattern(c: Ctx, e: unknown, pattern: string): number {
  if (!(e instanceof RegexError)) throw e
  return c.fail(e.message, e.message.endsWith('simulator') ? 'unsupported-option' : 'bad-argument', pattern, 2)
}

function* runGrep(c: Ctx): Gen<number> {
  const { o } = c
  const args = [...c.args]
  const pattern = o.get('e') ?? args.shift()
  if (pattern === undefined) {
    c.err("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n")
    c.issue('missing-operand')
    return 2
  }
  let search: (line: string) => Match[]
  try {
    search = compileRegex(pattern, o.has('F') ? 'fixed' : o.has('E') ? 'extended' : 'basic', o.has('i'))
  } catch (e) {
    return badPattern(c, e, pattern)
  }
  const context = (k: string) => Number(o.get(k) ?? o.get('C') ?? 0) || 0
  const [before, after] = [context('B'), context('A')]
  let found = false
  let trouble = false
  /** node null: standard input */
  const files: { name: string; node: VNode | null }[] = []
  const recursive = o.has('r')
  const collect = (node: VNode, name: string) => {
    if (node.type === 'directory') {
      let children: VNode[] = []
      if (!attempt(c, name, name, () => (children = c.m.fs.list(node, c.a)))) trouble = true
      for (const ch of [...children].sort((x, y) => collate(x.name, y.name))) collect(ch, joinPath(name, ch.name))
    } else if (node.type === 'file') files.push({ name, node })
  }
  if (!args.length && !recursive) files.push({ name: '(standard input)', node: null })
  for (const name of args.length || !recursive ? args : ['.']) {
    try {
      const node = c.m.fs.stat(name, c.a)
      if (node.type === 'directory' && !recursive) {
        c.err(`grep: ${name}: Is a directory\n`)
        c.issue('is-directory', name)
        trouble = true
      } else collect(node, name)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      c.fail(`${name}: ${e.message}`, issueKind(e.code), name)
      trouble = true
    }
  }
  const showName = o.has('H') || (!o.has('h') && (files.length > 1 || recursive))
  for (const f of files) {
    let text: string
    try {
      text = f.node ? c.m.fs.readNode(f.node, c.a) : yield* readStdin(c)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      c.fail(`${f.name}: ${e.message}`, issueKind(e.code), f.name)
      trouble = true
      continue
    }
    const lines = splitLines(text)
    const matches = (line: string): Match[] => {
      const all = search(line)
      const word = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}_]/u.test(ch)
      if (o.has('x')) return all.filter((m) => m.text === line)
      if (o.has('w')) return all.filter((m) => m.text && !word(line[m.index - 1]) && !word(line[m.index + m.text.length]))
      return all
    }
    const prefix = (n: number, sep: string) => `${showName ? `${c.tty ? color.file(f.name) : f.name}${sep}` : ''}${o.has('n') ? `${n + 1}${sep}` : ''}`
    let count = 0
    let printed = -1
    for (const [n, line] of lines.entries()) {
      const hits = matches(line)
      if (hits.length > 0 === o.has('v')) continue
      count++
      found = true
      if (o.has('q')) return 0
      if (o.has('c') || o.has('l')) continue
      if (o.has('o')) {
        for (const h of hits) if (h.text) c.out(`${prefix(n, ':')}${c.tty ? color.match(h.text) : h.text}\n`)
        continue
      }
      const from = Math.max(printed + 1, n - before)
      if ((before || after) && printed >= 0 && from > printed + 1) c.out('--\n')
      for (let i = from; i < n; i++) c.out(`${prefix(i, '-')}${lines[i]}\n`)
      let shown = line
      if (c.tty && !o.has('v')) {
        shown = ''
        let at = 0
        for (const h of hits) {
          shown += line.slice(at, h.index) + color.match(h.text)
          at = h.index + h.text.length
        }
        shown += line.slice(at)
      }
      c.out(`${prefix(n, ':')}${shown}\n`)
      printed = n
      // Trailing context stops at the next match, which prints itself.
      for (let i = n + 1; i <= n + after && i < lines.length && (matches(lines[i]!).length > 0) === o.has('v'); i++) {
        c.out(`${prefix(i, '-')}${lines[i]}\n`)
        printed = i
      }
    }
    if (o.has('c')) c.out(`${showName ? `${f.name}:` : ''}${count}\n`)
    else if (o.has('l') && count) c.out(`${f.name}\n`)
  }
  return trouble ? 2 : found ? 0 : 1
}

function* runSort(c: Ctx): Gen<number> {
  const { inputs, ok } = yield* readInputsAs(c, 'cannot read: ')
  if (!ok) return 2
  const lines = inputs.flatMap((i) => splitLines(i.text))
  const sep = c.o.get('t')
  const key = c.o.get('k')
  const k = key === undefined ? null : /^(\d+)(?:\.\d+)?([nr]*)(?:,(\d+)([nr]*))?$/.exec(key)
  if (key !== undefined && (!k || k[1] === '0')) return c.fail(`invalid number at field start: invalid count at start of ‘${key}’`, 'bad-argument', key, 2)
  const flags = (k?.[2] ?? '') + (k?.[4] ?? '')
  const field = (line: string) => {
    if (!k) return line
    const f = sep ? line.split(sep) : line.trim().split(/\s+/)
    return f.slice(Number(k[1]) - 1, k[3] ? Number(k[3]) : undefined).join(sep ?? ' ')
  }
  const numeric = c.o.has('n') || flags.includes('n')
  const num = (s: string) => parseFloat(/^\s*-?\d*\.?\d+/.exec(s)?.[0] ?? '0')
  const base = (x: string, y: string) => (numeric ? num(field(x)) - num(field(y)) : c.o.has('f') ? collate(field(x).toLowerCase(), field(y).toLowerCase()) : collate(field(x), field(y)))
  const sign = c.o.has('r') || flags.includes('r') ? -1 : 1
  lines.sort((x, y) => sign * (base(x, y) || (c.o.has('u') ? 0 : collate(x, y))))
  const result = c.o.has('u') ? lines.filter((l, i) => i === 0 || base(lines[i - 1]!, l) !== 0) : lines
  const target = c.o.get('o')
  if (target === undefined) c.out(joinLines(result))
  else if (!attempt(c, `open failed: ${target}`, target, () => c.m.fs.write(target, joinLines(result), c.a))) return 2
  return 0
}

/** readInputs with a different error prefix (sort says "cannot read: x: ..."). */
function* readInputsAs(c: Ctx, prefix: string): Gen<{ inputs: { name: string; text: string }[]; ok: boolean }> {
  for (const f of c.args) if (f !== '-' && !attempt(c, `${prefix}${f}`, f, () => c.m.fs.read(f, c.a))) return { inputs: [], ok: false }
  return yield* readInputs(c, c.args)
}

const positions = (spec: string): ((i: number) => boolean) | null => {
  const ranges = spec.split(',').map((p) => /^(\d+)?(-)?(\d+)?$/.exec(p))
  if (ranges.some((r) => !r || (!r[1] && !r[3]) || r[1] === '0')) return null
  return (i) => ranges.some((r) => i >= Number(r![1] ?? 1) && i <= (r![2] ? Number(r![3] ?? Infinity) : Number(r![1])))
}

/** Expands a tr SET: ranges, classes and escapes. */
function trSet(spec: string): string[] {
  const text = spec
    .replace(/\[:(\w+):\]/g, (all, n: string) => ({ lower: 'a-z', upper: 'A-Z', digit: '0-9', alpha: 'A-Za-z', alnum: 'A-Za-z0-9', space: ' \t\n', punct: '!-/:-@[-`{-~' })[n] ?? all)
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
  const chars = [...text]
  const out: string[] = []
  for (let i = 0; i < chars.length; i++) {
    if (chars[i + 1] === '-' && chars[i + 2] !== undefined) {
      const [a, b] = [chars[i]!.codePointAt(0)!, chars[i + 2]!.codePointAt(0)!]
      for (let x = a; x <= b && out.length < 2000; x++) out.push(String.fromCodePoint(x))
      i += 2
    } else out.push(chars[i]!)
  }
  return out
}

function* runNano(c: Ctx): Gen<number> {
  const path = c.args[0]
  const { fs } = c.m
  let content = ''
  let isNew = true
  let writable = true
  if (path !== undefined) {
    let node: VNode | null
    try {
      node = fs.find(path, c.a)
      if (node?.type === 'directory') return c.fail(`${path} is a directory`, 'is-directory', path)
      if (node) {
        content = fs.readNode(node, c.a)
        isNew = false
      }
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      return c.fail(`${path}: ${e.message}`, issueKind(e.code), path)
    }
    // Probe without side effects whether saving can succeed, to warn like nano does.
    writable = node ? canWrite(c, node) : canCreate(c, path)
  }
  if (!c.tty) return c.fail('Standard output is not a terminal', 'other')
  const save = (target: string, text: string): SaveResult => {
    if (!target) return { ok: false, error: 'No file name' }
    try {
      const body = text && !text.endsWith('\n') ? `${text}\n` : text
      fs.write(target, body, c.a)
      return { ok: true, lines: splitLines(body).length }
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      c.issue(issueKind(e.code), target)
      return { ok: false, error: `Error writing ${target}: ${e.message}` }
    }
  }
  yield { type: 'editor', path: path ?? '', content, isNew, writable, save }
  return 0
}
const canWrite = (c: Ctx, n: VNode) => c.cred.uid === 0 || ((n.permissions >> (n.owner === c.cred.name ? 6 : c.cred.groups.includes(n.group) ? 3 : 0)) & 2) !== 0
const canCreate = (c: Ctx, path: string) => {
  const parent = c.m.fs.peek(normalizePath(`${path}/..`, c.a.cwd))
  return parent?.type === 'directory' && canWrite(c, parent)
}

/** less and more: page a file or the output of a pipe. */
function* runPager(c: Ctx): Gen<number> {
  if (!c.args.length && c.stdin === null) {
    c.err(c.def.name === 'less' ? 'Missing filename ("less --help" for help)\n' : "more: bad usage\nTry 'more --help' for more information.\n")
    c.issue('missing-operand')
    return 1
  }
  let text = ''
  for (const f of c.args.length ? c.args : ['-']) {
    if (f === '-') text += c.stdin ?? ''
    else {
      try {
        text += c.m.fs.read(f, c.a)
      } catch (e) {
        if (!(e instanceof FsError)) throw e
        c.err(e.code === 'EISDIR' ? `${f} is a directory\n` : `${f}: ${e.message}\n`)
        c.issue(issueKind(e.code), f)
        return 1
      }
    }
  }
  yield* page(c, c.o.has('N') ? splitLines(text).map((l, i) => `${String(i + 1).padStart(7)} ${l}\n`).join('') : text, c.args[0] ?? '')
  return 0
}

export const textCommands: CommandDef[] = [
  {
    name: 'cat',
    summary: 'Concatenate FILE(s) to standard output',
    usage: ['cat [OPTION]... [FILE]...'],
    description: 'With no FILE, or when FILE is -, read standard input.',
    options: [
      { flags: '-n, --number', en: 'number all output lines', fa: 'همهٔ خط‌ها را شماره‌گذاری می‌کند.' },
      { flags: '-b, --number-nonblank', en: 'number nonempty output lines', fa: 'فقط خط‌های غیرخالی را شماره‌گذاری می‌کند.' },
      { flags: '-s, --squeeze-blank', en: 'suppress repeated empty output lines', fa: 'خط‌های خالی پشت سر هم را یکی می‌کند.' },
      { flags: '-E, --show-ends', en: 'display $ at end of each line', fa: 'در پایان هر خط علامت $ نشان می‌دهد.' },
    ],
    category: 'text',
    level: 'beginner',
    module: 'm05',
    dir: '/bin',
    fa: { title: 'نمایش محتوای فایل', desc: 'متن داخل فایل را روی صفحه چاپ می‌کند. اگر چند فایل بدهی، پشت سر هم چاپ می‌شوند. برای فایل‌های بلند less بهتر است.' },
    examples: [
      { cmd: 'cat welcome.txt', fa: 'نمایش یک فایل' },
      { cmd: 'cat -n welcome.txt', fa: 'نمایش با شمارهٔ خط' },
      { cmd: 'cat a.txt b.txt > all.txt', fa: 'چسباندن دو فایل در یک فایل تازه' },
    ],
    mistakes: [
      { wrong: 'cat Documents', fa: 'cat برای فایل است، نه پوشه. محتوای پوشه را با ls ببین.' },
      { wrong: 'cat', fa: 'بدون نام فایل، منتظر نوشتن تو می‌ماند. با Ctrl+C یا Ctrl+D خارج شو.' },
    ],
    related: ['less', 'head', 'tail', 'nano'],
    *run(c): Gen<number> {
      let n = 0
      let blank = false
      const show = (text: string) => {
        if (!['n', 'b', 's', 'E'].some((k) => c.o.has(k))) return c.out(text)
        const lines = splitLines(text)
        lines.forEach((line, i) => {
          if (c.o.has('s') && !line && blank) return
          blank = !line
          const number = c.o.has('b') ? (line ? `${String(++n).padStart(6)}\t` : '') : c.o.has('n') ? `${String(++n).padStart(6)}\t` : ''
          c.out(`${number}${line}${c.o.has('E') ? '$' : ''}${i < lines.length - 1 || text.endsWith('\n') ? '\n' : ''}`)
        })
      }
      let code = 0
      for (const f of c.args.length ? c.args : ['-']) {
        if (f !== '-') {
          let text = ''
          if (attempt(c, f, f, () => (text = c.m.fs.read(f, c.a)))) show(text)
          else code = 1
        } else if (c.stdin !== null) show(c.stdin)
        else
          for (;;) {
            // Typed lines are echoed one by one, as a real terminal does.
            const line = yield { type: 'input', prompt: '', secret: false }
            if (line === null) break
            show(`${line}\n`)
          }
      }
      return code
    },
  },
  {
    name: 'nano',
    summary: 'A small and friendly text editor',
    usage: ['nano [FILE]'],
    description: 'Keys: ^O write out, ^X exit, ^W search, ^K cut line, ^U paste, ^G help, ^C cursor position. F1 F2 F3 F6 F9 F10 work as alternatives where the browser reserves a key.',
    category: 'files',
    level: 'beginner',
    module: 'm06',
    textbook: true,
    dir: '/bin',
    fa: { title: 'ویرایشگر متن نانو', desc: 'فایل متنی را داخل ترمینال باز می‌کند تا بنویسی و ویرایش کنی. اگر فایل وجود نداشته باشد هنگام ذخیره ساخته می‌شود. علامت ^ یعنی کلید Ctrl: با Ctrl+O و سپس Enter ذخیره کن و با Ctrl+X خارج شو.' },
    examples: [
      { cmd: 'nano file.txt', fa: 'باز کردن یا ساختن file.txt' },
      { cmd: 'nano Documents/notes.txt', fa: 'ویرایش فایلی در پوشهٔ دیگر' },
    ],
    mistakes: [
      { wrong: 'exit (داخل nano)', fa: 'داخل nano هر چه بنویسی متن فایل است. برای خروج Ctrl+X را بزن.' },
      { wrong: 'Ctrl+X سپس N', fa: 'N یعنی تغییرها ذخیره نشوند. برای ذخیره Y و بعد Enter را بزن.' },
    ],
    related: ['cat', 'touch', 'less'],
    run: runNano,
  },
  {
    name: 'less',
    summary: 'View file contents one screen at a time',
    usage: ['less [-N] [FILE]...'],
    options: [{ flags: '-N, --LINE-NUMBERS', en: 'show line numbers', fa: 'شمارهٔ خط‌ها را نشان می‌دهد.' }],
    category: 'text',
    level: 'beginner',
    module: 'm10',
    fa: { title: 'نمایش صفحه‌به‌صفحه', desc: 'فایل بلند را صفحه‌به‌صفحه نشان می‌دهد. با فاصله و b جلو و عقب برو، با / جست‌وجو کن و با q خارج شو.' },
    examples: [{ cmd: 'less /etc/passwd', fa: 'مرور یک فایل' }, { cmd: 'ls -l /bin | less', fa: 'مرور خروجی بلند یک دستور' }],
    mistakes: [{ wrong: 'Ctrl+C برای خروج', fa: 'برای خروج از less کلید q را بزن.' }],
    related: ['more', 'cat', 'head', 'tail'],
    run: runPager,
  },
  {
    name: 'more',
    summary: 'Display the contents of a file in a terminal',
    usage: ['more [FILE]...'],
    category: 'text',
    level: 'beginner',
    module: 'm10',
    dir: '/bin',
    fa: { title: 'نمایش صفحه‌به‌صفحه (قدیمی)', desc: 'مانند less است ولی قدیمی‌تر و ساده‌تر. بیشتر وقت‌ها less بهتر است.' },
    examples: [{ cmd: 'more /etc/passwd', fa: 'مرور یک فایل' }],
    mistakes: [{ wrong: 'more', fa: 'نام فایل را بنویس یا خروجی دستوری را با | به آن بده.' }],
    related: ['less', 'cat'],
    run: runPager,
  },
  {
    name: 'head',
    summary: 'Output the first part of files',
    usage: ['head [OPTION]... [FILE]...'],
    description: 'Print the first 10 lines of each FILE to standard output.',
    options: [
      { flags: '-n, --lines=NUM', en: 'print the first NUM lines instead of the first 10', fa: 'به‌جای ۱۰ خط، NUM خط اول را چاپ می‌کند.' },
      { flags: '-c, --bytes=NUM', en: 'print the first NUM bytes of each file', fa: 'NUM نویسهٔ اول را چاپ می‌کند.' },
      { flags: '-q, --quiet', en: 'never print headers giving file names', fa: 'نام فایل‌ها را بالای خروجی نمی‌نویسد.' },
    ],
    numeric: 'n',
    category: 'text',
    level: 'beginner',
    module: 'm10',
    fa: { title: 'خط‌های اول فایل', desc: 'چند خط اول فایل را نشان می‌دهد؛ به‌طور پیش‌فرض ۱۰ خط.' },
    examples: [{ cmd: 'head -n 5 students.txt', fa: 'پنج خط اول' }],
    mistakes: [{ wrong: 'head -n students.txt', fa: 'بعد از -n باید عدد بیاید: head -n 5 students.txt' }],
    related: ['tail', 'less', 'cat'],
    run: (c) => headTail(c, (x, n) => x.slice(0, c.o.get('n')?.startsWith('-') ? Math.max(0, x.length - n) : n)),
  },
  {
    name: 'tail',
    summary: 'Output the last part of files',
    usage: ['tail [OPTION]... [FILE]...'],
    description: 'Print the last 10 lines of each FILE to standard output. Following a growing file (-f) is not supported in this simulator.',
    options: [
      { flags: '-n, --lines=[+]NUM', en: 'output the last NUM lines, or use +NUM to start with line NUM', fa: 'NUM خط آخر؛ یا با +NUM از خط شمارهٔ NUM تا پایان.' },
      { flags: '-c, --bytes=[+]NUM', en: 'output the last NUM bytes', fa: 'NUM نویسهٔ آخر را چاپ می‌کند.' },
      { flags: '-q, --quiet', en: 'never print headers giving file names', fa: 'نام فایل‌ها را بالای خروجی نمی‌نویسد.' },
    ],
    numeric: 'n',
    unsupported: 'fFsvz',
    category: 'text',
    level: 'beginner',
    module: 'm10',
    fa: { title: 'خط‌های آخر فایل', desc: 'چند خط آخر فایل را نشان می‌دهد. برای دیدن تازه‌ترین رویدادها در فایل‌های گزارش (log) بسیار کاربرد دارد.' },
    examples: [{ cmd: 'tail -n 10 log.txt', fa: 'ده خط آخر' }, { cmd: 'tail -n +2 list.csv', fa: 'از خط دوم تا آخر؛ یعنی بدون سرستون' }],
    mistakes: [{ wrong: 'tail -f log.txt', fa: 'دنبال کردن زندهٔ فایل در این شبیه‌ساز پشتیبانی نمی‌شود.' }],
    related: ['head', 'less', 'cat'],
    run: (c) => headTail(c, (x, n, plus) => (plus ? x.slice(Math.max(0, n - 1)) : n === 0 ? [] : x.slice(-n))),
  },
  {
    name: 'wc',
    summary: 'Print newline, word, and byte counts for each FILE',
    usage: ['wc [OPTION]... [FILE]...'],
    options: [
      { flags: '-l, --lines', en: 'print the newline counts', fa: 'فقط تعداد خط‌ها.' },
      { flags: '-w, --words', en: 'print the word counts', fa: 'فقط تعداد کلمه‌ها.' },
      { flags: '-c, --bytes', en: 'print the byte counts', fa: 'فقط تعداد بایت‌ها.' },
      { flags: '-m, --chars', en: 'print the character counts', fa: 'فقط تعداد نویسه‌ها (برای متن فارسی با تعداد بایت فرق دارد).' },
    ],
    category: 'text',
    level: 'beginner',
    module: 'm10',
    fa: { title: 'شمارش خط، کلمه و بایت', desc: 'تعداد خط‌ها، کلمه‌ها و بایت‌های فایل را می‌شمارد. ترکیب آن با grep برای شمردن نتایج رایج است.' },
    examples: [{ cmd: 'wc -l students.txt', fa: 'تعداد خط‌ها' }, { cmd: 'ls | wc -l', fa: 'تعداد فایل‌ها و پوشه‌ها' }],
    mistakes: [{ wrong: 'wc', fa: 'بدون نام فایل منتظر ورودی صفحه‌کلید می‌ماند؛ با Ctrl+D تمام کن.' }],
    related: ['grep', 'cat', 'sort'],
    *run(c): Gen<number> {
      const { inputs, ok } = yield* readInputs(c, c.args)
      const picked = ['l', 'w', 'm', 'c'].filter((k) => c.o.has(k))
      const keys = picked.length ? picked : ['l', 'w', 'c']
      const rows = inputs.map((i) => ({
        name: i.name === '-' ? '' : i.name === 'standard input' ? '-' : i.name,
        n: { l: i.text.split('\n').length - 1, w: i.text.split(/\s+/).filter(Boolean).length, m: [...i.text].length, c: byteLength(i.text) } as Record<string, number>,
      }))
      if (rows.length > 1) rows.push({ name: 'total', n: Object.fromEntries(['l', 'w', 'm', 'c'].map((k) => [k, rows.reduce((s, r) => s + r.n[k]!, 0)])) })
      const single = keys.length === 1 && rows.length === 1
      const width = single ? 1 : c.args.length ? Math.max(1, ...rows.map((r) => String(r.n.c).length)) : 7
      for (const r of rows) c.out(`${keys.map((k) => String(r.n[k]).padStart(width)).join(' ')}${r.name ? ` ${r.name}` : ''}\n`)
      return ok ? 0 : 1
    },
  },
  {
    name: 'grep',
    summary: 'Print lines that match patterns',
    usage: ['grep [OPTION]... PATTERNS [FILE]...'],
    options: [
      { flags: '-i, --ignore-case', en: 'ignore case distinctions in patterns and data', fa: 'حروف کوچک و بزرگ را یکی می‌گیرد.' },
      { flags: '-v, --invert-match', en: 'select non-matching lines', fa: 'خط‌هایی را نشان می‌دهد که عبارت در آن‌ها نیست.' },
      { flags: '-n, --line-number', en: 'print line number with output lines', fa: 'شمارهٔ خط را هم می‌نویسد.' },
      { flags: '-c, --count', en: 'print only a count of selected lines per FILE', fa: 'فقط تعداد خط‌های پیداشده.' },
      { flags: '-r, --recursive', en: 'search all files under each directory', fa: 'در همهٔ فایل‌های یک پوشه و زیرپوشه‌هایش می‌گردد.' },
      { flags: '-l, --files-with-matches', en: 'print only names of FILEs with selected lines', fa: 'فقط نام فایل‌هایی که عبارت را دارند.' },
      { flags: '-w, --word-regexp', en: 'match only whole words', fa: 'فقط کلمهٔ کامل را پیدا می‌کند.' },
      { flags: '-x, --line-regexp', en: 'match only whole lines', fa: 'کل خط باید با عبارت یکی باشد.' },
      { flags: '-o, --only-matching', en: 'show only the part of a line that matches', fa: 'فقط همان بخش پیداشده را چاپ می‌کند.' },
      { flags: '-E, --extended-regexp', en: 'PATTERNS are extended regular expressions', fa: 'عبارت منظم گسترده؛ مثلاً a|b یعنی a یا b.' },
      { flags: '-F, --fixed-strings', en: 'PATTERNS are plain strings', fa: 'عبارت را متن ساده می‌گیرد، نه الگو.' },
      { flags: '-e, --regexp=PATTERN', en: 'use PATTERN for matching', fa: 'الگو را صریح مشخص می‌کند.' },
      { flags: '-A, --after-context=NUM', en: 'print NUM lines of trailing context', fa: 'NUM خط بعد از هر نتیجه را هم نشان می‌دهد.' },
      { flags: '-B, --before-context=NUM', en: 'print NUM lines of leading context', fa: 'NUM خط قبل از هر نتیجه را هم نشان می‌دهد.' },
      { flags: '-C, --context=NUM', en: 'print NUM lines of output context', fa: 'NUM خط قبل و بعد از هر نتیجه.' },
      { flags: '-H, --with-filename', en: 'print the file name for each match', fa: 'نام فایل را کنار هر نتیجه می‌نویسد.' },
      { flags: '-h, --no-filename', en: 'suppress the file name prefix on output', fa: 'نام فایل را نمی‌نویسد.' },
      { flags: '-q, --quiet', en: 'suppress all normal output', fa: 'چیزی چاپ نمی‌کند؛ فقط کد خروج مهم است.' },
    ],
    unsupported: 'PfmsyLbTUZzaR',
    usageExit: 2,
    exitStatus: '0 if a line is selected, 1 if no lines were selected, 2 if an error occurred.',
    category: 'text',
    level: 'intermediate',
    module: 'm10',
    dir: '/bin',
    fa: { title: 'جست‌وجوی متن داخل فایل', desc: 'خط‌هایی از فایل را نشان می‌دهد که عبارت دلخواه در آن‌ها هست. به حروف کوچک و بزرگ حساس است، مگر با -i.' },
    examples: [
      { cmd: 'grep "Ali" students.txt', fa: 'خط‌هایی که Ali دارند' },
      { cmd: 'grep -i error log.txt', fa: 'بدون حساسیت به حروف' },
      { cmd: 'grep -c Network students.txt', fa: 'فقط تعداد خط‌ها' },
    ],
    mistakes: [
      { wrong: 'grep students.txt Ali', fa: 'ترتیب برعکس است: اول عبارت، بعد نام فایل.' },
      { wrong: 'grep Ali Reza list.txt', fa: 'عبارت دوکلمه‌ای را داخل نقل‌قول بگذار: grep "Ali Reza" list.txt' },
    ],
    related: ['find', 'wc', 'sort'],
    run: function* (c) {
      try {
        return yield* runGrep(c)
      } catch (e) {
        return badPattern(c, e, c.o.get('e') ?? c.args[0] ?? '')
      }
    },
  },
  {
    name: 'sort',
    summary: 'Write sorted concatenation of all FILE(s) to standard output',
    usage: ['sort [OPTION]... [FILE]...'],
    options: [
      { flags: '-r, --reverse', en: 'reverse the result of comparisons', fa: 'ترتیب برعکس.' },
      { flags: '-n, --numeric-sort', en: 'compare according to string numerical value', fa: 'مقایسهٔ عددی؛ بدون آن 10 قبل از 9 می‌آید.' },
      { flags: '-u, --unique', en: 'output only the first of an equal run', fa: 'خط‌های تکراری را یک‌بار می‌نویسد.' },
      { flags: '-k, --key=KEYDEF', en: 'sort via a key; KEYDEF gives the field number', fa: 'بر اساس ستون شمارهٔ گفته‌شده مرتب می‌کند.' },
      { flags: '-t, --field-separator=SEP', en: 'use SEP instead of blanks between fields', fa: 'جداکنندهٔ ستون‌ها؛ مثلاً ویرگول.' },
      { flags: '-f, --ignore-case', en: 'fold lower case to upper case characters', fa: 'حروف کوچک و بزرگ را یکی می‌گیرد.' },
      { flags: '-o, --output=FILE', en: 'write result to FILE instead of standard output', fa: 'نتیجه را در فایل می‌نویسد.' },
    ],
    usageExit: 2,
    category: 'text',
    level: 'intermediate',
    module: 'm10',
    fa: { title: 'مرتب‌سازی خط‌ها', desc: 'خط‌های فایل را مرتب و چاپ می‌کند. فایل اصلی تغییر نمی‌کند.' },
    examples: [{ cmd: 'sort names.txt', fa: 'ترتیب الفبایی' }, { cmd: 'sort -t, -k3 -n scores.csv', fa: 'مرتب‌سازی عددی بر اساس ستون سوم' }],
    mistakes: [{ wrong: 'sort scores.txt', fa: 'برای عددها از -n استفاده کن؛ وگرنه 100 قبل از 20 می‌آید.' }, { wrong: 'sort a.txt > a.txt', fa: 'پوسته اول a.txt را خالی می‌کند! نتیجه را در فایل دیگری بنویس یا از -o استفاده کن.' }],
    related: ['uniq', 'cut', 'wc'],
    run: runSort,
  },
  {
    name: 'uniq',
    summary: 'Report or omit repeated lines',
    usage: ['uniq [OPTION]... [INPUT]'],
    description: 'Filter adjacent matching lines from INPUT. Repeated lines are only detected if they are adjacent, so sort first.',
    options: [
      { flags: '-c, --count', en: 'prefix lines by the number of occurrences', fa: 'تعداد تکرار هر خط را کنارش می‌نویسد.' },
      { flags: '-d, --repeated', en: 'only print duplicate lines, one for each group', fa: 'فقط خط‌های تکراری.' },
      { flags: '-u, --unique', en: 'only print unique lines', fa: 'فقط خط‌هایی که تکرار نشده‌اند.' },
      { flags: '-i, --ignore-case', en: 'ignore differences in case when comparing', fa: 'حروف کوچک و بزرگ را یکی می‌گیرد.' },
    ],
    category: 'text',
    level: 'intermediate',
    module: 'm10',
    fa: { title: 'حذف خط‌های تکراری', desc: 'خط‌های تکراری «پشت سر هم» را یکی می‌کند؛ برای همین معمولاً اول sort می‌زنیم.' },
    examples: [{ cmd: 'sort cities.txt | uniq', fa: 'فهرست بدون تکرار' }, { cmd: 'sort cities.txt | uniq -c', fa: 'تعداد تکرار هر مورد' }],
    mistakes: [{ wrong: 'uniq cities.txt', fa: 'اگر فایل مرتب نباشد تکراری‌های دور از هم باقی می‌مانند.' }],
    related: ['sort', 'wc'],
    *run(c): Gen<number> {
      const { inputs, ok } = yield* readInputs(c, c.args.slice(0, 1))
      if (!ok) return 1
      const groups: { line: string; n: number }[] = []
      const same = (a: string, b: string) => (c.o.has('i') ? a.toLowerCase() === b.toLowerCase() : a === b)
      for (const line of splitLines(inputs[0]!.text)) {
        const last = groups.at(-1)
        if (last && same(last.line, line)) last.n++
        else groups.push({ line, n: 1 })
      }
      const shown = groups.filter((g) => (c.o.has('d') ? g.n > 1 : c.o.has('u') ? g.n === 1 : true))
      c.out(shown.map((g) => `${c.o.has('c') ? `${String(g.n).padStart(7)} ` : ''}${g.line}\n`).join(''))
      return 0
    },
  },
  {
    name: 'cut',
    summary: 'Remove sections from each line of files',
    usage: ['cut OPTION... [FILE]...'],
    options: [
      { flags: '-d, --delimiter=DELIM', en: 'use DELIM instead of TAB for field delimiter', fa: 'جداکنندهٔ ستون‌ها.' },
      { flags: '-f, --fields=LIST', en: 'select only these fields', fa: 'شمارهٔ ستون‌های دلخواه؛ مثل 1,3 یا 2-4.' },
      { flags: '-c, --characters=LIST', en: 'select only these characters', fa: 'شمارهٔ نویسه‌های دلخواه.' },
    ],
    category: 'text',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'جدا کردن ستون‌ها', desc: 'از هر خط فقط ستون‌های دلخواه را نگه می‌دارد؛ برای فایل‌های جدول‌مانند (CSV) مناسب است.' },
    examples: [{ cmd: 'cut -d: -f1 /etc/passwd', fa: 'فقط نام کاربران' }],
    mistakes: [{ wrong: 'cut -f1 list.csv', fa: 'جداکنندهٔ پیش‌فرض Tab است؛ برای ویرگول -d, بنویس.' }],
    related: ['sort', 'grep', 'tr'],
    *run(c): Gen<number> {
      const f = c.o.get('f')
      const ch = c.o.get('c')
      const spec = f ?? ch
      if (spec === undefined) return c.fail("you must specify a list of bytes, characters, or fields\nTry 'cut --help' for more information.", 'missing-operand')
      const pick = positions(spec)
      if (!pick) return c.fail(`invalid field value ‘${spec}’`, 'bad-argument', spec)
      const d = c.o.get('d') ?? '\t'
      if ([...d].length !== 1) return c.fail("the delimiter must be a single character\nTry 'cut --help' for more information.", 'bad-argument', d)
      const { inputs, ok } = yield* readInputs(c, c.args)
      for (const line of inputs.flatMap((i) => splitLines(i.text))) {
        const parts = f === undefined ? [...line] : line.split(d)
        c.out(`${f !== undefined && parts.length === 1 ? line : parts.filter((_, i) => pick(i + 1)).join(f === undefined ? '' : d)}\n`)
      }
      return ok ? 0 : 1
    },
  },
  {
    name: 'tr',
    summary: 'Translate or delete characters',
    usage: ['tr [OPTION]... SET1 [SET2]'],
    options: [
      { flags: '-d, --delete', en: 'delete characters in SET1, do not translate', fa: 'نویسه‌های SET1 را حذف می‌کند.' },
      { flags: '-s, --squeeze-repeats', en: 'replace each repeated character with a single one', fa: 'تکرار پشت سر هم یک نویسه را یکی می‌کند.' },
    ],
    category: 'text',
    level: 'intermediate',
    module: 'm11',
    fa: { title: 'تبدیل نویسه‌ها', desc: 'نویسه‌های ورودی را عوض یا حذف می‌کند؛ مثلاً حروف کوچک را بزرگ می‌کند. فقط از ورودی استاندارد می‌خواند.' },
    examples: [{ cmd: 'echo linux | tr a-z A-Z', fa: 'تبدیل به حروف بزرگ' }],
    mistakes: [{ wrong: 'tr a-z A-Z file.txt', fa: 'tr نام فایل نمی‌گیرد؛ بنویس tr a-z A-Z < file.txt' }],
    related: ['cut', 'sort'],
    *run(c): Gen<number> {
      const need = c.o.has('d') || c.o.has('s') ? 1 : 2
      const wrong = operands(c, need, 2)
      if (wrong !== null) return wrong
      const text = yield* readStdin(c)
      const set1 = trSet(c.args[0]!)
      const set2 = c.args[1] === undefined ? [] : trSet(c.args[1])
      const map = new Map(set1.map((x, i) => [x, set2[Math.min(i, set2.length - 1)]]))
      let out = ''
      const squeeze = c.o.has('s') ? new Set(set2.length ? set2 : set1) : null
      let prev = ''
      for (const x of text) {
        if (c.o.has('d') && map.has(x)) continue
        const y = c.o.has('d') ? x : (map.get(x) ?? x)
        if (squeeze?.has(y) && prev === y) continue
        out += y
        prev = y
      }
      c.out(out)
      return 0
    },
  },
  {
    name: 'tee',
    summary: 'Copy standard input to each FILE, and also to standard output',
    usage: ['tee [OPTION]... [FILE]...'],
    options: [{ flags: '-a, --append', en: 'append to the given FILEs, do not overwrite', fa: 'به انتهای فایل اضافه می‌کند.' }],
    category: 'text',
    level: 'advanced',
    module: 'm11',
    fa: { title: 'هم نمایش، هم ذخیره', desc: 'ورودی را هم روی صفحه نشان می‌دهد و هم در فایل می‌نویسد. با sudo tee می‌شود در فایل‌های سیستمی نوشت.' },
    examples: [{ cmd: 'ls | tee list.txt', fa: 'نمایش و ذخیرهٔ هم‌زمان' }, { cmd: 'echo "192.168.1.30 printer" | sudo tee -a /etc/hosts', fa: 'افزودن خط به فایل سیستمی' }],
    mistakes: [{ wrong: 'sudo echo x > /etc/hosts', fa: 'باز کردن فایل با > کار پوستهٔ خودت است، نه sudo؛ از sudo tee استفاده کن.' }],
    related: ['cat', 'echo'],
    *run(c): Gen<number> {
      const text = yield* readStdin(c)
      c.out(text)
      let code = 0
      for (const f of c.args) if (!attempt(c, f, f, () => c.m.fs.write(f, text, c.a, c.o.has('a')))) code = 1
      return code
    },
  },
]
