import { color } from '../ansi'
import { baseName, FsError, joinPath, normalizePath } from '../fs'
import { globMatch } from '../glob'
import { EXECUTABLE_MARK } from '../machine'
import { applyMode, modeString, octal, typeChar } from '../perms'
import type { CommandDef, Ctx, Gen, VNode } from '../types'
import { findUser, readGroups } from '../users'
import { attempt, collate, humanSize, issueKind, MONTHS, operands, pad, quoteName, zone } from '../util'

/* -------------------------------------------------------------------- ls */
const paint = (n: VNode, text: string) => (n.type === 'directory' ? color.dir(text) : n.type === 'symlink' ? color.link(text) : n.permissions & 0o111 ? color.exec(text) : text)
const suffix = (n: VNode) => (n.type === 'directory' ? '/' : n.type === 'symlink' ? '@' : n.permissions & 0o111 ? '*' : '')

export function listDate(t: number, now: number): string {
  const d = new Date(t)
  const recent = Math.abs(now - t) < 182 * 86_400_000
  return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${recent ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ` ${d.getFullYear()}`}`
}

function links(c: Ctx, n: VNode) {
  return n.type === 'directory' ? 2 + c.m.fs.childrenOf(n).filter((x) => x.type === 'directory').length : 1
}

interface Entry {
  name: string
  node: VNode
}

function printEntries(c: Ctx, entries: Entry[], width = c.m.cols) {
  const { o, tty } = c
  const label = (e: Entry) => (tty ? quoteName(e.name) : e.name) + (o.has('F') && !o.has('l') ? suffix(e.node) : '')
  if (o.has('l')) {
    const size = (n: VNode) => (o.has('h') ? humanSize(c.m.fs.sizeOf(n)) : String(c.m.fs.sizeOf(n)))
    const cols = entries.map((e) => [String(links(c, e.node)), e.node.owner, e.node.group, size(e.node)])
    const w = [0, 1, 2, 3].map((i) => Math.max(0, ...cols.map((r) => r[i]!.length)))
    entries.forEach((e, i) => {
      const [l, owner, group, s] = cols[i]!
      const n = e.node
      const inode = o.has('i') ? `${String(262144 + Number(n.id.slice(1)))} ` : ''
      const name = (tty ? paint(n, label(e)) : label(e)) + (n.type === 'symlink' ? ` -> ${n.target}` : o.has('F') ? suffix(n) : '')
      c.out(`${inode}${typeChar(n.type, n.special)}${modeString(n.permissions)} ${l!.padStart(w[0]!)} ${owner!.padEnd(w[1]!)} ${group!.padEnd(w[2]!)} ${s!.padStart(w[3]!)} ${listDate(n.modifiedAt, c.m.now())} ${name}\n`)
    })
    return
  }
  const labels = entries.map((e) => (o.has('i') ? `${262144 + Number(e.node.id.slice(1))} ` : '') + label(e))
  if (!tty || o.has('1')) {
    entries.forEach((e, i) => c.out(`${tty ? paint(e.node, labels[i]!) : labels[i]}\n`))
    return
  }
  if (!entries.length) return
  // Column layout: fewest rows whose columns fit the screen, filled top to bottom.
  let rows = 1
  let widths: number[] = []
  for (; rows <= labels.length; rows++) {
    widths = []
    for (let i = 0; i < labels.length; i += rows) widths.push(Math.max(...labels.slice(i, i + rows).map((x) => x.length)))
    if (widths.reduce((s, x) => s + x + 2, -2) <= width) break
  }
  rows = Math.min(rows, labels.length)
  for (let r = 0; r < rows; r++) {
    let line = ''
    for (let i = r, k = 0; i < labels.length; i += rows, k++) {
      const more = i + rows < labels.length
      line += paint(entries[i]!.node, labels[i]!) + (more ? ' '.repeat(widths[k]! - labels[i]!.length + 2) : '')
    }
    c.out(`${line}\n`)
  }
}

function runLs(c: Ctx): number {
  const { fs } = c.m
  const { o } = c
  const all = o.has('a')
  const sort = (list: Entry[]) => {
    if (o.has('S')) list.sort((x, y) => fs.sizeOf(y.node) - fs.sizeOf(x.node) || collate(x.name, y.name))
    else if (o.has('t')) list.sort((x, y) => y.node.modifiedAt - x.node.modifiedAt || collate(x.name, y.name))
    else list.sort((x, y) => collate(x.name, y.name))
    return o.has('r') ? list.reverse() : list
  }
  let code = 0
  const files: Entry[] = []
  const dirs: Entry[] = []
  for (const path of c.args.length ? c.args : ['.']) {
    try {
      const node = fs.stat(path, c.a, !o.has('l') || path.endsWith('/'))
      ;(node.type === 'directory' && !o.has('d') ? dirs : files).push({ name: path, node })
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      code = c.fail(`cannot access '${path}': ${e.message}`, issueKind(e.code), path, 2)
    }
  }
  if (files.length) printEntries(c, sort(files))
  let first = !files.length
  const showName = o.has('R') || c.args.length > 1
  const show = (e: Entry) => {
    let children: VNode[]
    try {
      children = fs.list(e.node, c.a)
    } catch (x) {
      if (!(x instanceof FsError)) throw x
      code = c.fail(`cannot open directory '${e.name}': ${x.message}`, issueKind(x.code), e.name, 2)
      return
    }
    if (!first) c.out('\n')
    first = false
    if (showName) c.out(`${e.name}:\n`)
    const entries = sort(children.filter((n) => all || o.has('A') || !n.name.startsWith('.')).map((node) => ({ name: node.name, node })))
    if (all) entries.unshift({ name: '.', node: e.node }, { name: '..', node: fs.parentOf(e.node) })
    if (o.has('l')) {
      const blocks = entries.reduce((s, x) => s + fs.diskSize(x.node), 0)
      c.out(`total ${o.has('h') ? humanSize(blocks) : blocks / 1024}\n`)
    }
    printEntries(c, entries)
    if (o.has('R')) for (const x of entries) if (x.node.type === 'directory' && x.name !== '.' && x.name !== '..') show({ name: joinPath(e.name, x.name), node: x.node })
  }
  sort(dirs).forEach(show)
  return code
}

/* ------------------------------------------------------- cp, mv, rm */
/** Resolves DEST: when it is a directory the source keeps its name inside it. */
function destination(c: Ctx, sources: string[], dest: string, verb: string): ((src: string) => string) | null {
  const node = c.m.fs.find(dest, c.a)
  if (node?.type === 'directory') return (src) => joinPath(dest, baseName(normalizePath(src, c.a.cwd)))
  if (sources.length > 1) {
    c.fail(`target '${dest}': ${node ? 'Not a directory' : 'No such file or directory'}`, node ? 'not-directory' : 'not-found', dest)
    return null
  }
  if (!node && dest.endsWith('/') && c.m.fs.find(sources[0]!, c.a)?.type !== 'directory') {
    c.fail(`cannot ${verb} regular file '${dest}': Not a directory`, 'not-directory', dest)
    return null
  }
  return () => dest
}

/** Asks "…? " on the keyboard; anything starting with y or Y means yes. */
function* confirm(c: Ctx, question: string): Gen<boolean> {
  const answer = yield { type: 'input', prompt: `${c.def.name}: ${question} `, secret: false }
  return /^\s*y/i.test(answer ?? '')
}

function fileOperands(c: Ctx): boolean {
  const help = `\nTry '${c.def.name} --help' for more information.`
  if (!c.args.length) c.fail(`missing file operand${help}`, 'missing-operand')
  else if (c.args.length === 1) c.fail(`missing destination file operand after '${c.args[0]}'${help}`, 'missing-operand', c.args[0])
  return c.args.length >= 2
}

function* runCp(c: Ctx): Gen<number> {
  if (!fileOperands(c)) return 1
  const { fs } = c.m
  const recursive = c.o.has('r') || c.o.has('a')
  const keep = c.o.has('p') || c.o.has('a')
  const sources = c.args.slice(0, -1)
  const target = destination(c, sources, c.args.at(-1)!, 'create')
  if (!target) return 1
  let code = 0
  const copy = function* (src: VNode, from: string, to: string): Gen<void> {
    const existing = fs.find(to, c.a)
    if (src.type === 'directory') {
      if (existing && existing.type !== 'directory') {
        code = c.fail(`cannot overwrite non-directory '${to}' with directory '${from}'`, 'not-directory', to)
        return
      }
      const children = fs.list(src, c.a)
      if (!existing) {
        const dir = fs.mkdir(to, c.a)
        dir.permissions = src.permissions
        if (c.o.has('v')) c.out(`'${from}' -> '${to}'\n`)
      }
      for (const child of children) yield* copy(child, joinPath(from, child.name), joinPath(to, child.name))
      return
    }
    if (existing?.id === src.id) {
      code = c.fail(`'${from}' and '${to}' are the same file`, 'bad-argument', to)
      return
    }
    if (existing && c.o.has('n')) return
    if (existing && c.o.has('i') && !(yield* confirm(c, `overwrite '${to}'?`))) return
    if (src.type === 'symlink') fs.symlink(src.target!, to, c.a)
    else fs.copyFile(src, to, c.a, keep)
    if (c.o.has('v')) c.out(`'${from}' -> '${to}'\n`)
  }
  for (const source of sources) {
    try {
      const node = fs.stat(source, c.a)
      const to = target(source)
      if (node.type === 'directory' && !recursive) {
        code = c.fail(`-r not specified; omitting directory '${source}'`, 'is-directory', source)
        continue
      }
      const parent = fs.find(normalizePath(`${to}/..`, c.a.cwd), c.a)
      if (node.type === 'directory' && parent && fs.isInside(parent, node)) {
        code = c.fail(`cannot copy a directory, '${source}', into itself, '${to}'`, 'bad-argument', to)
        continue
      }
      yield* copy(node, source, to)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      const exists = fs.find(source, c.a)
      code = c.fail(exists ? (e.code === 'EACCES' && exists.type === 'file' && !readable(c, exists) ? `cannot open '${source}' for reading: ${e.message}` : `cannot create regular file '${target(source)}': ${e.message}`) : `cannot stat '${source}': ${e.message}`, issueKind(e.code), exists ? target(source) : source)
    }
  }
  return code
}
const readable = (c: Ctx, n: VNode) => {
  try {
    c.m.fs.readNode(n, c.a)
    return true
  } catch {
    return false
  }
}

function* runMv(c: Ctx): Gen<number> {
  if (!fileOperands(c)) return 1
  const { fs } = c.m
  const sources = c.args.slice(0, -1)
  const target = destination(c, sources, c.args.at(-1)!, 'create')
  if (!target) return 1
  let code = 0
  for (const source of sources) {
    const to = target(source)
    try {
      const node = fs.stat(source, c.a, false)
      const existing = fs.find(to, c.a, false)
      if (existing?.id === node.id) {
        code = c.fail(`'${source}' and '${to}' are the same file`, 'bad-argument', to)
        continue
      }
      if (existing && c.o.has('n')) continue
      if (existing && c.o.has('i') && !(yield* confirm(c, `overwrite '${to}'?`))) continue
      fs.rename(node, to, c.a)
      if (c.o.has('v')) c.out(`renamed '${source}' -> '${to}'\n`)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      const text = !fs.find(source, c.a, false)
        ? `cannot stat '${source}': ${e.message}`
        : e.code === 'EINVAL'
          ? `cannot move '${source}' to a subdirectory of itself, '${to}'`
          : `cannot move '${source}' to '${to}': ${e.message}`
      code = c.fail(text, issueKind(e.code), fs.find(source, c.a, false) ? to : source)
    }
  }
  return code
}

function* runRm(c: Ctx): Gen<number> {
  const { fs } = c.m
  const force = c.o.has('f')
  if (!c.args.length) return force ? 0 : operands(c, 1)!
  let code = 0
  const remove = function* (node: VNode, label: string): Gen<boolean> {
    if (node.type === 'directory') {
      const children = [...fs.list(node, c.a)]
      if (children.length && c.o.has('i') && !(yield* confirm(c, `descend into directory '${label}'?`))) return false
      let all = true
      for (const child of children) if (!(yield* remove(child, joinPath(label, child.name)))) all = false
      if (!all) return false
    }
    const what = node.type === 'directory' ? 'directory' : node.type === 'symlink' ? 'symbolic link' : node.content ? 'regular file' : 'regular empty file'
    if (c.o.has('i') && !(yield* confirm(c, `remove ${what} '${label}'?`))) return false
    if (!attempt(c, `cannot remove '${label}'`, label, () => fs.remove(node, c.a))) {
      code = 1
      return false
    }
    if (c.o.has('v')) c.out(node.type === 'directory' ? `removed directory '${label}'\n` : `removed '${label}'\n`)
    return true
  }
  for (const path of c.args) {
    let node: VNode | null
    try {
      node = fs.find(path, c.a, false)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      code = c.fail(`cannot remove '${path}': ${e.message}`, issueKind(e.code), path)
      continue
    }
    if (!node) {
      if (!force) code = c.fail(`cannot remove '${path}': No such file or directory`, 'not-found', path)
      continue
    }
    if (/(^|\/)\.\.?\/*$/.test(path)) {
      code = c.fail(`refusing to remove '.' or '..' directory: skipping '${path}'`, 'bad-argument', path)
      continue
    }
    if (node.parent === null) {
      c.err("rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe\n")
      c.issue('bad-argument', '/')
      code = 1
      continue
    }
    if (node.type === 'directory' && !c.o.has('r')) {
      if (c.o.has('d')) {
        if (!attempt(c, `cannot remove '${path}'`, path, () => fs.remove(node, c.a))) code = 1
      } else code = c.fail(`cannot remove '${path}': Is a directory`, 'is-directory', path)
      continue
    }
    try {
      yield* remove(node, path)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      code = c.fail(`cannot remove '${path}': ${e.message}`, issueKind(e.code), path)
    }
  }
  return code
}

/* ------------------------------------------------------------ tree, file */
function runTree(c: Ctx): number {
  const { fs } = c.m
  const limit = c.o.has('L') ? Number(c.o.get('L')) : Infinity
  if (!(limit >= 1)) return c.fail('Invalid level, must be greater than 0.', 'bad-argument', c.o.get('L'))
  let dirs = 0
  let files = 0
  let code = 0
  const walk = (dir: VNode, prefix: string, depth: number) => {
    if (depth > limit) return
    let list: VNode[]
    try {
      list = fs.list(dir, c.a)
    } catch {
      return
    }
    list = list.filter((n) => (c.o.has('a') || !n.name.startsWith('.')) && (!c.o.has('d') || n.type === 'directory')).sort((x, y) => collate(x.name, y.name))
    list.forEach((n, i) => {
      const last = i === list.length - 1
      c.out(`${prefix}${last ? '└── ' : '├── '}${c.tty ? paint(n, n.name) : n.name}${n.type === 'symlink' ? ` -> ${n.target}` : ''}\n`)
      if (n.type === 'directory') {
        dirs++
        walk(n, `${prefix}${last ? '    ' : '│   '}`, depth + 1)
      } else files++
    })
  }
  for (const path of c.args.length ? c.args : ['.']) {
    const node = fs.find(path, c.a)
    if (node?.type !== 'directory') {
      c.out(`${path}  [error opening dir]\n`)
      c.issue(node ? 'not-directory' : 'not-found', path)
      code = 2
      continue
    }
    c.out(`${c.tty ? paint(node, path) : path}\n`)
    walk(node, '', 1)
  }
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  c.out(`\n${plural(dirs, 'directory', 'directories')}${c.o.has('d') ? '' : `, ${plural(files, 'file', 'files')}`}\n`)
  return code
}

export function describeFile(n: VNode): string {
  if (n.type === 'directory') return n.permissions & 0o1000 ? 'sticky, directory' : 'directory'
  if (n.type === 'symlink') return `symbolic link to ${n.target}`
  if (n.special) return 'character special (1/3)'
  const text = n.content ?? ''
  if (!text) return 'empty'
  if (text.startsWith(EXECUTABLE_MARK)) return 'ELF 64-bit LSB pie executable, x86-64 (simulated)'
  const kind = /[^\0-\u007f]/.test(text) ? 'Unicode text, UTF-8 text' : 'ASCII text'
  if (/^#!.*\b(ba)?sh\b/.test(text)) return `Bourne-Again shell script, ${kind} executable`
  if (/^\s*[{[]/.test(text)) {
    try {
      JSON.parse(text)
      return 'JSON text data'
    } catch {
      /* not JSON */
    }
  }
  if (/^\s*<!doctype html|^\s*<html/i.test(text)) return `HTML document, ${kind}`
  return `${kind}${text.endsWith('\n') ? '' : ', with no line terminators'}`
}

/* ------------------------------------------------------------------ find */
function* runFind(c: Ctx): Gen<number> {
  const { fs } = c.m
  const args = [...c.args]
  const paths: string[] = []
  while (args.length && !/^[-!(]/.test(args[0]!)) paths.push(args.shift()!)
  if (!paths.length) paths.push('.')
  type Test = (n: VNode, path: string) => boolean | Gen<boolean>
  const tests: Test[] = []
  let maxDepth = Infinity
  let minDepth = 0
  let acts = false
  let code = 0
  let negate = false
  const add = (t: Test) => {
    const not = negate
    negate = false
    tests.push(
      not
        ? function* (n, p) {
            const r = t(n, p)
            return !(typeof r === 'boolean' ? r : yield* r)
          }
        : t,
    )
  }
  const bad = (message: string, detail?: string, kind: 'bad-argument' | 'missing-operand' | 'unsupported-option' | 'bad-option' = 'bad-argument') => c.fail(message, kind, detail)
  while (args.length) {
    const key = args.shift()!
    if (key === '!' || key === '-not') {
      negate = !negate
      continue
    }
    if (key === '-print' || key === '-a') {
      if (key === '-print') {
        acts = true
        add((_, p) => (c.out(`${p}\n`), true))
      }
      continue
    }
    if (key === '-empty') {
      add((n) => (n.type === 'directory' ? !n.children!.length : n.type === 'file' && !n.content))
      continue
    }
    if (key === '-delete') {
      acts = true
      add((n, p) => attempt(c, `cannot delete '${p}'`, p, () => fs.remove(n, c.a)) || ((code = 1), false))
      continue
    }
    if (key === '-exec') {
      const end = args.indexOf(';')
      if (end < 1) return bad("missing argument to `-exec'", '-exec', 'missing-operand')
      const cmd = args.splice(0, end + 1).slice(0, -1)
      acts = true
      add(function* (_, p) {
        return (yield* c.m.runArgv(cmd.map((x) => x.replaceAll('{}', p)), { io: { stdin: '', out: { write: c.out, tty: c.tty }, err: { write: c.err, tty: true } }, session: c.session, cred: c.cred, env: c.env, via: 'find' })) === 0
      })
      continue
    }
    if (!['-name', '-iname', '-type', '-user', '-group', '-size', '-perm', '-maxdepth', '-mindepth', '-mtime', '-path'].includes(key)) {
      if (['-o', '-or', '(', '-newer', '-regex', '-mmin', '-atime', '-ls', '-print0', '-prune'].includes(key)) return bad(`'${key}' is not supported in this simulator`, key, 'unsupported-option')
      return key.startsWith('-') ? bad(`unknown predicate \`${key}'`, key, 'bad-option') : bad(`paths must precede expression: \`${key}'`, key)
    }
    const value = args.shift()
    if (value === undefined) return bad(`missing argument to \`${key}'`, key, 'missing-operand')
    if (key === '-name' || key === '-iname') add((n, p) => globMatch(value, n.name || baseName(p), key === '-iname'))
    else if (key === '-path') add((_, p) => globMatch(value, p))
    else if (key === '-type') {
      if (!/^[fdl]$/.test(value)) return bad(`Unknown argument to -type: ${value}`, value)
      add((n) => typeChar(n.type).replace('-', 'f') === value)
    } else if (key === '-user') {
      if (!findUser(c.m.fs, value)) return bad(`‘${value}’ is not the name of a known user`, value)
      add((n) => n.owner === value)
    } else if (key === '-group') {
      if (!readGroups(c.m.fs).some((g) => g.name === value)) return bad(`‘${value}’ is not the name of an existing group`, value)
      add((n) => n.group === value)
    } else if (key === '-perm') {
      const m = /^([-/]?)([0-7]{1,4})$/.exec(value)
      if (!m) return bad(`invalid mode ‘${value}’`, value)
      const bits = parseInt(m[2]!, 8)
      add((n) => (m[1] === '-' ? (n.permissions & bits) === bits : m[1] === '/' ? (n.permissions & bits) !== 0 : n.permissions === bits))
    } else if (key === '-size') {
      const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(value)
      if (!m) return bad(`Invalid argument \`${value}' to -size`, value)
      const unit = { c: 1, k: 1024, M: 1024 ** 2, G: 1024 ** 3, '': 512 }[m[3]!]!
      add((n) => {
        const units = Math.ceil(fs.sizeOf(n) / unit)
        return m[1] === '+' ? units > Number(m[2]) : m[1] === '-' ? units < Number(m[2]) : units === Number(m[2])
      })
    } else if (key === '-mtime') {
      const m = /^([+-]?)(\d+)$/.exec(value)
      if (!m) return bad(`invalid argument \`${value}' to \`-mtime'`, value)
      add((n) => {
        const days = Math.floor((c.m.now() - n.modifiedAt) / 86_400_000)
        return m[1] === '+' ? days > Number(m[2]) : m[1] === '-' ? days < Number(m[2]) : days === Number(m[2])
      })
    } else {
      if (!/^\d+$/.test(value)) return bad(`Expected a positive decimal integer argument to ${key}, but got ‘${value}’`, value)
      if (key === '-maxdepth') maxDepth = Number(value)
      else minDepth = Number(value)
    }
  }
  const depthFirst = c.args.includes('-delete')
  const visit = function* (n: VNode, path: string, depth: number): Gen<void> {
    const test = function* (): Gen<void> {
      if (depth < minDepth) return
      for (const t of tests) {
        const r = t(n, path)
        if (!(typeof r === 'boolean' ? r : yield* r)) return
      }
      if (!acts) c.out(`${path}\n`)
    }
    if (!depthFirst) yield* test()
    if (n.type === 'directory' && depth < maxDepth && fs.get(n.id)) {
      let children: VNode[] = []
      if (!attempt(c, `‘${path}’`, path, () => (children = fs.list(n, c.a)))) code = 1
      for (const child of children) yield* visit(child, joinPath(path, child.name), depth + 1)
    }
    if (depthFirst) yield* test()
  }
  for (const path of paths) {
    let node: VNode | undefined
    if (attempt(c, `‘${path}’`, path, () => (node = fs.stat(path, c.a, false)))) yield* visit(node!, path, 0)
    else code = 1
  }
  return code
}

export const fileCommands: CommandDef[] = [
  {
    name: 'pwd',
    summary: 'Print the name of the current working directory',
    usage: ['pwd'],
    category: 'navigation',
    level: 'beginner',
    module: 'm03',
    textbook: true,
    builtin: true,
    fa: { title: 'مسیر جاری کجاست؟', desc: 'مسیر کامل پوشه‌ای را که اکنون در آن هستی نشان می‌دهد؛ یعنی از ریشه (/) تا همین‌جا.' },
    examples: [{ cmd: 'pwd', fa: 'نمایش مسیر جاری' }],
    mistakes: [{ wrong: 'PWD', fa: 'نام دستور با حروف کوچک است.' }],
    related: ['cd', 'ls'],
    run: (c) => c.out(`${c.session.cwd}\n`),
  },
  {
    name: 'cd',
    summary: 'Change the shell working directory',
    usage: ['cd [dir]'],
    description: 'Change the current directory to DIR. The default DIR is the value of the HOME shell variable. A DIR of - returns to the previous directory.',
    category: 'navigation',
    level: 'beginner',
    module: 'm03',
    textbook: true,
    builtin: true,
    fa: { title: 'رفتن به پوشهٔ دیگر', desc: 'مسیر جاری را عوض می‌کند. cd .. یک پوشه بالاتر می‌رود، cd / به ریشه و cd ~ (یا cd تنها) به پوشهٔ خانه.' },
    examples: [
      { cmd: 'cd Documents', fa: 'ورود به پوشهٔ Documents در مسیر جاری' },
      { cmd: 'cd ..', fa: 'رفتن به پوشهٔ بالاتر (والد)' },
      { cmd: 'cd /', fa: 'رفتن به ریشهٔ سیستم فایل' },
      { cmd: 'cd ~', fa: 'رفتن به پوشهٔ خانه' },
      { cmd: 'cd -', fa: 'برگشتن به پوشهٔ قبلی' },
    ],
    mistakes: [
      { wrong: 'cd..', fa: 'بین cd و .. باید فاصله باشد: cd ..' },
      { wrong: 'cd My Folder', fa: 'اگر نام پوشه فاصله دارد آن را داخل نقل‌قول بگذار: cd "My Folder"' },
      { wrong: 'cd /Documents', fa: 'علامت / در ابتدا یعنی از ریشه شروع کن. برای پوشهٔ داخل مسیر جاری بنویس cd Documents.' },
    ],
    related: ['pwd', 'ls'],
    run: (c) => {
      if (c.args.length > 1) return c.fail('too many arguments', 'extra-operand', c.args.join(' '))
      const s = c.session
      let path = c.args[0]
      if (path === undefined) path = s.env.HOME ?? '/'
      if (path === '-') {
        if (!s.prevCwd) return c.fail('OLDPWD not set', 'other')
        path = s.prevCwd
        c.out(`${path}\n`)
      }
      if (path === '') return
      const full = normalizePath(path, s.cwd)
      try {
        const node = c.m.fs.stat(full, c.a)
        if (node.type !== 'directory') throw new FsError('ENOTDIR')
        c.m.fs.stat(joinPath(full, '.'), c.a) // checks permission to enter
      } catch (e) {
        if (!(e instanceof FsError)) throw e
        return c.fail(`${path}: ${e.message}`, issueKind(e.code), path)
      }
      s.prevCwd = s.cwd
      s.cwd = full
    },
  },
  {
    name: 'ls',
    summary: 'List directory contents',
    usage: ['ls [OPTION]... [FILE]...'],
    description: 'List information about the FILEs (the current directory by default). Entries are sorted alphabetically.',
    options: [
      { flags: '-a, --all', en: 'do not ignore entries starting with .', fa: 'فایل‌های مخفی را هم نشان می‌دهد (نام‌هایی که با نقطه شروع می‌شوند).' },
      { flags: '-A, --almost-all', en: 'do not list implied . and ..', fa: 'مثل -a ولی . و .. را نشان نمی‌دهد.' },
      { flags: '-l', en: 'use a long listing format', fa: 'فهرست کامل: دسترسی‌ها، مالک، گروه، اندازه و زمان.' },
      { flags: '-h, --human-readable', en: 'with -l, print sizes like 1K 234M 2G', fa: 'همراه -l، اندازه‌ها را با واحد خوانا (K و M) نشان می‌دهد.' },
      { flags: '-R, --recursive', en: 'list subdirectories recursively', fa: 'محتوای زیرپوشه‌ها را هم فهرست می‌کند.' },
      { flags: '-t', en: 'sort by time, newest first', fa: 'مرتب‌سازی بر اساس زمان؛ تازه‌ترین‌ها اول.' },
      { flags: '-S', en: 'sort by file size, largest first', fa: 'مرتب‌سازی بر اساس اندازه؛ بزرگ‌ترین‌ها اول.' },
      { flags: '-r, --reverse', en: 'reverse order while sorting', fa: 'ترتیب را برعکس می‌کند.' },
      { flags: '-d, --directory', en: 'list directories themselves, not their contents', fa: 'خود پوشه را نشان می‌دهد، نه محتوایش را.' },
      { flags: '-F, --classify', en: 'append indicator (one of */@) to entries', fa: 'به آخر نام پوشه‌ها / و به فایل‌های اجرایی * اضافه می‌کند.' },
      { flags: '-i, --inode', en: 'print the index number of each file', fa: 'شمارهٔ inode هر فایل را چاپ می‌کند.' },
      { flags: '-1', en: 'list one file per line', fa: 'هر نام را در یک خط می‌نویسد.' },
    ],
    unsupported: 'bBcCDfgGHIklLmnNopqQsTuUvwxXZ',
    usageExit: 2,
    exitStatus: '0 if OK, 2 if a file or directory cannot be accessed or an option is wrong.',
    category: 'navigation',
    level: 'beginner',
    module: 'm04',
    textbook: true,
    dir: '/bin',
    fa: { title: 'فهرست فایل‌ها و پوشه‌ها', desc: 'محتوای یک پوشه را نشان می‌دهد. بدون آرگومان، پوشهٔ جاری را فهرست می‌کند. گزینه‌ها را می‌شود با هم نوشت: ls -la یعنی -l و -a با هم.' },
    examples: [
      { cmd: 'ls', fa: 'محتوای پوشهٔ جاری' },
      { cmd: 'ls -l', fa: 'فهرست با جزئیات' },
      { cmd: 'ls -a', fa: 'همراه با فایل‌های مخفی' },
      { cmd: 'ls -la', fa: 'هم جزئیات و هم فایل‌های مخفی' },
      { cmd: 'ls -lh /etc', fa: 'جزئیات پوشهٔ /etc با اندازهٔ خوانا' },
    ],
    mistakes: [
      { wrong: 'ls-l', fa: 'بین نام دستور و گزینه باید فاصله باشد: ls -l' },
      { wrong: 'ls -L', fa: 'حرف کوچک و بزرگ در گزینه‌ها دو معنی متفاوت دارد؛ فهرست کامل -l است.' },
    ],
    related: ['cd', 'pwd', 'tree', 'stat'],
    run: runLs,
  },
  {
    name: 'tree',
    summary: 'List contents of directories in a tree-like format',
    usage: ['tree [-adL LEVEL] [DIRECTORY]...'],
    options: [
      { flags: '-a', en: 'all files are listed, including hidden ones', fa: 'فایل‌های مخفی را هم نشان می‌دهد.' },
      { flags: '-d', en: 'list directories only', fa: 'فقط پوشه‌ها را نشان می‌دهد.' },
      { flags: '-L LEVEL', en: 'descend only LEVEL directories deep', fa: 'فقط تا عمق گفته‌شده پایین می‌رود.' },
    ],
    category: 'navigation',
    level: 'beginner',
    module: 'm04',
    fa: { title: 'نمایش درختی پوشه‌ها', desc: 'پوشه‌ها و فایل‌ها را به شکل درخت نشان می‌دهد تا ببینی هر چیز داخل کدام پوشه است.' },
    examples: [
      { cmd: 'tree', fa: 'درخت پوشهٔ جاری' },
      { cmd: 'tree -L 1 /', fa: 'فقط یک سطح از ریشه' },
    ],
    mistakes: [{ wrong: 'tree -L', fa: 'گزینهٔ -L یک عدد می‌خواهد؛ مثلاً tree -L 2.' }],
    related: ['ls', 'find'],
    run: runTree,
  },
  {
    name: 'mkdir',
    summary: 'Create the DIRECTORY(ies), if they do not already exist',
    usage: ['mkdir [OPTION]... DIRECTORY...'],
    options: [
      { flags: '-p, --parents', en: 'no error if existing, make parent directories as needed', fa: 'پوشه‌های میانی را هم در صورت نبودن می‌سازد و اگر پوشه از قبل باشد خطا نمی‌دهد.' },
      { flags: '-m, --mode=MODE', en: 'set file mode (as in chmod)', fa: 'سطح دسترسی پوشهٔ جدید را همان ابتدا تعیین می‌کند.' },
      { flags: '-v, --verbose', en: 'print a message for each created directory', fa: 'برای هر پوشهٔ ساخته‌شده یک پیام چاپ می‌کند.' },
    ],
    category: 'files',
    level: 'beginner',
    module: 'm05',
    textbook: true,
    dir: '/bin',
    fa: { title: 'ساخت پوشه', desc: 'یک یا چند پوشهٔ تازه می‌سازد. mkdir school فقط یک پوشه می‌سازد، ولی mkdir -p school/linux اگر school هم نباشد اول آن را می‌سازد.' },
    examples: [
      { cmd: 'mkdir school', fa: 'ساخت پوشهٔ school' },
      { cmd: 'mkdir a b c', fa: 'ساخت سه پوشه با یک دستور' },
      { cmd: 'mkdir -p school/linux', fa: 'ساخت پوشهٔ تودرتو به‌همراه والدش' },
    ],
    mistakes: [
      { wrong: 'mkdir', fa: 'mkdir به نام پوشه نیاز دارد.' },
      { wrong: 'mkdir my school', fa: 'این دستور دو پوشهٔ my و school می‌سازد. برای یک نام فاصله‌دار بنویس mkdir "my school".' },
      { wrong: 'mkdir school/linux', fa: 'اگر school وجود نداشته باشد خطا می‌گیری؛ از -p استفاده کن.' },
    ],
    related: ['rmdir', 'cd', 'touch'],
    run: (c) => {
      const wrong = operands(c, 1)
      if (wrong !== null) return wrong
      const mode = c.o.get('m')
      const bits = mode === undefined ? undefined : applyMode(0o777, mode, true)
      if (bits === null) return c.fail(`invalid mode ‘${mode}’`, 'bad-argument', mode)
      let code = 0
      for (const path of c.args) {
        const make = (p: string) => {
          c.m.fs.mkdir(p, c.a, bits)
          if (c.o.has('v')) c.out(`mkdir: created directory '${p}'\n`)
        }
        const ok = attempt(c, `cannot create directory ‘${path}’`, path, () => {
          if (!c.o.has('p')) return make(path)
          const parts = path.split('/')
          for (let i = 1; i <= parts.length; i++) {
            const p = parts.slice(0, i).join('/')
            if (!p || parts[i - 1] === '') continue
            const node = c.m.fs.find(p, c.a)
            if (!node) make(p)
            else if (node.type !== 'directory') throw new FsError(i === parts.length ? 'EEXIST' : 'ENOTDIR')
          }
        })
        if (!ok) code = 1
      }
      return code
    },
  },
  {
    name: 'rmdir',
    summary: 'Remove the DIRECTORY(ies), if they are empty',
    usage: ['rmdir [OPTION]... DIRECTORY...'],
    options: [{ flags: '-p, --parents', en: 'remove DIRECTORY and its ancestors', fa: 'پوشه و پوشه‌های والد خالی آن را پاک می‌کند.' }],
    category: 'files',
    level: 'beginner',
    module: 'm07',
    dir: '/bin',
    fa: { title: 'حذف پوشهٔ خالی', desc: 'فقط پوشهٔ خالی را پاک می‌کند؛ به همین دلیل از rm -r امن‌تر است.' },
    examples: [{ cmd: 'rmdir old', fa: 'حذف پوشهٔ خالی old' }],
    mistakes: [{ wrong: 'rmdir school', fa: 'اگر پوشه خالی نباشد پیام Directory not empty می‌گیری. اول محتوایش را بررسی کن.' }],
    related: ['mkdir', 'rm'],
    run: (c) => {
      const wrong = operands(c, 1)
      if (wrong !== null) return wrong
      let code = 0
      for (const path of c.args) {
        const parts = path.replace(/\/+$/, '').split('/')
        for (let n = parts.length; n > 0; n--) {
          const p = parts.slice(0, n).join('/')
          if (!p) break
          const ok = attempt(c, `failed to remove '${p}'`, p, () => {
            const node = c.m.fs.stat(p, c.a, false)
            if (node.type !== 'directory') throw new FsError('ENOTDIR')
            c.m.fs.remove(node, c.a)
          })
          if (!ok) code = 1
          if (!ok || !c.o.has('p')) break
        }
      }
      return code
    },
  },
  {
    name: 'touch',
    summary: 'Update the access and modification times of each FILE to the current time',
    usage: ['touch [OPTION]... FILE...'],
    description: 'A FILE argument that does not exist is created empty, unless -c is supplied.',
    options: [{ flags: '-c, --no-create', en: 'do not create any files', fa: 'اگر فایل وجود نداشته باشد آن را نمی‌سازد.' }],
    category: 'files',
    level: 'beginner',
    module: 'm05',
    dir: '/bin',
    fa: { title: 'ساخت فایل خالی', desc: 'اگر فایل وجود نداشته باشد یک فایل خالی می‌سازد و اگر وجود داشته باشد فقط زمان آن را به‌روز می‌کند؛ محتوا پاک نمی‌شود.' },
    examples: [
      { cmd: 'touch notes.txt', fa: 'ساخت فایل خالی notes.txt' },
      { cmd: 'touch a.txt b.txt', fa: 'ساخت دو فایل با هم' },
    ],
    mistakes: [{ wrong: 'touch lessons/new.txt', fa: 'اگر پوشهٔ lessons نباشد خطا می‌گیری؛ touch پوشه نمی‌سازد.' }],
    related: ['nano', 'mkdir', 'stat'],
    run: (c) => {
      if (!c.args.length) return c.fail("missing file operand\nTry 'touch --help' for more information.", 'missing-operand')
      let code = 0
      for (const p of c.args) if (!attempt(c, `cannot touch '${p}'`, p, () => c.m.fs.touch(p, c.a, !c.o.has('c')))) code = 1
      return code
    },
  },
  {
    name: 'cp',
    summary: 'Copy SOURCE to DEST, or multiple SOURCE(s) to DIRECTORY',
    usage: ['cp [OPTION]... SOURCE DEST', 'cp [OPTION]... SOURCE... DIRECTORY'],
    options: [
      { flags: '-r, -R, --recursive', en: 'copy directories recursively', fa: 'پوشه را با همهٔ محتوایش کپی می‌کند؛ برای کپی پوشه لازم است.' },
      { flags: '-i, --interactive', en: 'prompt before overwrite', fa: 'پیش از جایگزین کردن فایل موجود می‌پرسد.' },
      { flags: '-n, --no-clobber', en: 'do not overwrite an existing file', fa: 'فایل موجود را جایگزین نمی‌کند.' },
      { flags: '-p', en: 'preserve mode, ownership and timestamps', fa: 'دسترسی‌ها و زمان فایل را حفظ می‌کند.' },
      { flags: '-a, --archive', en: 'same as -r with all attributes preserved', fa: 'کپی کامل پوشه با حفظ دسترسی و زمان؛ مناسب نسخهٔ پشتیبان.' },
      { flags: '-v, --verbose', en: 'explain what is being done', fa: 'هر کپی را گزارش می‌دهد.' },
    ],
    category: 'files',
    level: 'beginner',
    module: 'm07',
    dir: '/bin',
    fa: { title: 'کپی فایل و پوشه', desc: 'از مبدأ یک نسخهٔ تازه در مقصد می‌سازد و مبدأ دست‌نخورده می‌ماند. اگر مقصد یک پوشه باشد، فایل با همان نام داخل آن کپی می‌شود.' },
    examples: [
      { cmd: 'cp report.txt backup.txt', fa: 'کپی با نام تازه' },
      { cmd: 'cp report.txt Documents/', fa: 'کپی به داخل یک پوشه' },
      { cmd: 'cp -r project project-backup', fa: 'کپی کامل یک پوشه' },
    ],
    mistakes: [
      { wrong: 'cp project backup', fa: 'برای کپی پوشه باید -r بنویسی: cp -r project backup' },
      { wrong: 'cp report.txt', fa: 'مقصد را ننوشته‌ای. cp هم مبدأ و هم مقصد می‌خواهد.' },
    ],
    related: ['mv', 'rm', 'ls'],
    run: runCp,
  },
  {
    name: 'mv',
    summary: 'Rename SOURCE to DEST, or move SOURCE(s) to DIRECTORY',
    usage: ['mv [OPTION]... SOURCE DEST', 'mv [OPTION]... SOURCE... DIRECTORY'],
    options: [
      { flags: '-i, --interactive', en: 'prompt before overwrite', fa: 'پیش از جایگزین کردن فایل موجود می‌پرسد.' },
      { flags: '-n, --no-clobber', en: 'do not overwrite an existing file', fa: 'فایل موجود را جایگزین نمی‌کند.' },
      { flags: '-f, --force', en: 'do not prompt before overwriting', fa: 'بدون پرسیدن جایگزین می‌کند.' },
      { flags: '-v, --verbose', en: 'explain what is being done', fa: 'هر جابه‌جایی را گزارش می‌دهد.' },
    ],
    category: 'files',
    level: 'beginner',
    module: 'm07',
    dir: '/bin',
    fa: { title: 'جابه‌جایی و تغییر نام', desc: 'فایل یا پوشه را به جای تازه می‌برد؛ دیگر در جای قبلی نیست. اگر مقصد فقط یک نام تازه در همان پوشه باشد، نتیجه تغییر نام است.' },
    examples: [
      { cmd: 'mv report.txt Documents/', fa: 'بردن فایل به پوشهٔ Documents' },
      { cmd: 'mv old.txt new.txt', fa: 'تغییر نام فایل' },
    ],
    mistakes: [
      { wrong: 'mv report.txt documents', fa: 'اگر پوشه‌ای با نام documents (حرف کوچک) نباشد، فایل به documents تغییر نام می‌دهد!' },
      { wrong: 'mv a.txt b.txt', fa: 'اگر b.txt از قبل باشد بدون پرسیدن جایگزین می‌شود؛ با -i بپرس.' },
    ],
    related: ['cp', 'rm'],
    run: runMv,
  },
  {
    name: 'rm',
    summary: 'Remove (unlink) the FILE(s)',
    usage: ['rm [OPTION]... [FILE]...'],
    description: 'By default, rm does not remove directories. Removed files cannot be recovered: there is no trash.',
    options: [
      { flags: '-r, -R, --recursive', en: 'remove directories and their contents recursively', fa: 'پوشه را با همهٔ محتوایش حذف می‌کند.' },
      { flags: '-f, --force', en: 'ignore nonexistent files, never prompt', fa: 'سؤال نمی‌پرسد و دربارهٔ فایل‌های ناموجود خطا نمی‌دهد.' },
      { flags: '-i', en: 'prompt before every removal', fa: 'پیش از هر حذف می‌پرسد.' },
      { flags: '-d, --dir', en: 'remove empty directories', fa: 'پوشهٔ خالی را هم حذف می‌کند.' },
      { flags: '-v, --verbose', en: 'explain what is being done', fa: 'هر حذف را گزارش می‌دهد.' },
    ],
    category: 'files',
    level: 'beginner',
    module: 'm07',
    dir: '/bin',
    fa: { title: 'حذف فایل و پوشه', desc: 'فایل را برای همیشه حذف می‌کند؛ در لینوکس دستور rm سطل بازیافت ندارد. پیش از زدن rm -r همیشه با ls مطمئن شو چه چیزی را پاک می‌کنی.' },
    examples: [
      { cmd: 'rm old.txt', fa: 'حذف یک فایل' },
      { cmd: 'rm -i *.txt', fa: 'حذف فایل‌های txt با پرسش' },
      { cmd: 'rm -r old-project', fa: 'حذف پوشه با محتوایش' },
    ],
    mistakes: [
      { wrong: 'rm school', fa: 'برای حذف پوشه -r لازم است؛ یا اگر خالی است از rmdir استفاده کن.' },
      { wrong: 'rm -rf *', fa: 'همه‌چیز را در مسیر جاری بدون پرسش پاک می‌کند. در سیستم واقعی بسیار خطرناک است.' },
    ],
    related: ['rmdir', 'mv', 'ls'],
    run: runRm,
  },
  {
    name: 'ln',
    summary: 'Make links between files',
    usage: ['ln -s TARGET LINK_NAME'],
    description: 'This simulator supports symbolic links only.',
    options: [
      { flags: '-s, --symbolic', en: 'make symbolic links', fa: 'پیوند نمادین می‌سازد؛ یعنی یک میان‌بر به فایل یا پوشهٔ دیگر.' },
      { flags: '-f, --force', en: 'remove existing destination files', fa: 'اگر مقصد وجود داشته باشد جایگزینش می‌کند.' },
    ],
    category: 'files',
    level: 'advanced',
    module: 'm07',
    dir: '/bin',
    fa: { title: 'ساخت پیوند نمادین', desc: 'یک میان‌بر می‌سازد که به فایل یا پوشهٔ دیگری اشاره می‌کند. اگر فایل اصلی حذف شود، پیوند خراب می‌شود.' },
    examples: [{ cmd: 'ln -s Documents/report.txt report-link', fa: 'ساخت میان‌بر به گزارش' }],
    mistakes: [{ wrong: 'ln -s link target', fa: 'ترتیب مهم است: اول فایل اصلی، بعد نام میان‌بر.' }],
    related: ['ls', 'cp', 'file'],
    run: (c) => {
      if (!c.o.has('s')) return c.fail('hard links are not supported in this simulator; use -s', 'unsupported-option', 'ln')
      if (!c.args.length) return c.fail("missing file operand\nTry 'ln --help' for more information.", 'missing-operand')
      const [target, link = baseName(c.args[0]!)] = c.args
      const dir = c.m.fs.find(link, c.a)
      const path = dir?.type === 'directory' ? joinPath(link, baseName(target!)) : link
      const old = c.m.fs.find(path, c.a, false)
      if (old && old.type !== 'directory' && c.o.has('f')) c.m.fs.remove(old, c.a)
      return attempt(c, `failed to create symbolic link '${path}'`, path, () => c.m.fs.symlink(target!, path, c.a)) ? 0 : 1
    },
  },
  {
    name: 'file',
    summary: 'Determine file type',
    usage: ['file [-b] FILE...'],
    options: [{ flags: '-b, --brief', en: 'do not prepend filenames to output lines', fa: 'نام فایل را در ابتدای خط نمی‌نویسد.' }],
    category: 'files',
    level: 'beginner',
    module: 'm04',
    fa: { title: 'نوع فایل چیست؟', desc: 'از روی محتوا (نه پسوند) می‌گوید فایل از چه نوعی است: متن، پوشه، برنامهٔ اجرایی و غیره.' },
    examples: [{ cmd: 'file welcome.txt', fa: 'نوع یک فایل متنی' }, { cmd: 'file /bin/ls', fa: 'نوع یک برنامه' }],
    mistakes: [{ wrong: 'file', fa: 'نام فایل را هم بنویس.' }],
    related: ['stat', 'cat', 'ls'],
    run: (c) => {
      if (!c.args.length) return c.fail("missing file operand\nTry 'file --help' for more information.", 'missing-operand')
      const width = Math.max(...c.args.map((a) => a.length))
      for (const p of c.args) {
        const head = c.o.has('b') ? '' : `${`${p}:`.padEnd(width + 2)}`
        let text: string
        try {
          text = describeFile(c.m.fs.stat(p, c.a, false))
        } catch (e) {
          if (!(e instanceof FsError)) throw e
          text = `cannot open \`${p}' (${e.message})`
          c.issue(issueKind(e.code), p)
        }
        c.out(`${head}${text}\n`)
      }
    },
  },
  {
    name: 'stat',
    summary: 'Display file or file system status',
    usage: ['stat [OPTION]... FILE...'],
    options: [{ flags: '-c, --format=FORMAT', en: 'use FORMAT: %n name, %s size, %a octal mode, %A mode, %U owner, %G group, %F type', fa: 'فقط اطلاعات خواسته‌شده را چاپ می‌کند؛ مثلاً %a دسترسی عددی و %U مالک.' }],
    category: 'files',
    level: 'intermediate',
    module: 'm04',
    fa: { title: 'مشخصات کامل فایل', desc: 'اندازه، دسترسی عددی و حرفی، مالک، گروه و زمان‌های یک فایل را نشان می‌دهد.' },
    examples: [{ cmd: 'stat welcome.txt', fa: 'همهٔ مشخصات' }, { cmd: 'stat -c %a welcome.txt', fa: 'فقط دسترسی عددی' }],
    mistakes: [{ wrong: 'stat', fa: 'نام فایل لازم است.' }],
    related: ['ls', 'file', 'chmod'],
    run: (c) => {
      const wrong = operands(c, 1)
      if (wrong !== null) return wrong
      let code = 0
      for (const p of c.args) {
        const ok = attempt(c, `cannot statx '${p}'`, p, () => {
          const n = c.m.fs.stat(p, c.a, false)
          const size = c.m.fs.sizeOf(n)
          const kind = n.type === 'directory' ? 'directory' : n.type === 'symlink' ? 'symbolic link' : n.special ? 'character special file' : size ? 'regular file' : 'regular empty file'
          const mode = `${typeChar(n.type, n.special)}${modeString(n.permissions)}`
          const format = c.o.get('c')
          if (format !== undefined) {
            const map: Record<string, string> = { n: p, s: String(size), a: n.permissions.toString(8), A: mode, U: n.owner, G: n.group, F: kind }
            return c.out(`${format.replace(/%([nsaAUGF])/g, (_, k: string) => map[k]!)}\n`)
          }
          const uid = findUser(c.m.fs, n.owner)?.uid ?? n.owner
          const gid = readGroups(c.m.fs).find((g) => g.name === n.group)?.gid ?? n.group
          const time = (t: number) => {
            const d = new Date(t)
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}000000 ${zone(d)}`
          }
          c.out(
            `  File: ${p}${n.target ? ` -> ${n.target}` : ''}\n  Size: ${String(size).padEnd(15)} Blocks: ${String(c.m.fs.diskSize(n) / 512).padEnd(10)} IO Block: 4096   ${kind}\n` +
              `Inode: ${262144 + Number(n.id.slice(1))}      Links: ${links(c, n)}\n` +
              `Access: (${pad(0, 1)}${octal(n.permissions)}/${mode})  Uid: (${String(uid).padStart(5)}/${n.owner.padStart(8)})   Gid: (${String(gid).padStart(5)}/${n.group.padStart(8)})\n` +
              `Modify: ${time(n.modifiedAt)}\n Birth: ${time(n.createdAt)}\n`,
          )
        })
        if (!ok) code = 1
      }
      return code
    },
  },
  {
    name: 'find',
    summary: 'Search for files in a directory hierarchy',
    usage: ['find [path...] [expression]'],
    description: 'Tests are combined with AND. -o and parentheses are not supported in this simulator.',
    raw: true,
    options: [
      { flags: '-name PATTERN', en: 'base of file name matches shell PATTERN', fa: 'نام فایل با الگو یکی باشد؛ الگو را داخل نقل‌قول بنویس.' },
      { flags: '-iname PATTERN', en: 'like -name, but case insensitive', fa: 'مثل -name ولی بدون حساسیت به حروف کوچک و بزرگ.' },
      { flags: '-type C', en: 'file is of type f (file), d (directory) or l (link)', fa: 'نوع: f فایل، d پوشه، l پیوند.' },
      { flags: '-maxdepth N', en: 'descend at most N levels', fa: 'حداکثر N سطح پایین می‌رود.' },
      { flags: '-mindepth N', en: 'do not apply tests at levels less than N', fa: 'از سطح N به بعد را بررسی می‌کند.' },
      { flags: '-user NAME', en: 'file is owned by user NAME', fa: 'فایل‌هایی که مالکشان این کاربر است.' },
      { flags: '-group NAME', en: 'file belongs to group NAME', fa: 'فایل‌هایی که گروهشان این گروه است.' },
      { flags: '-size [+-]N[ckMG]', en: 'file uses N units of space', fa: 'بر اساس اندازه؛ مثلاً +1k یعنی بزرگ‌تر از یک کیلوبایت.' },
      { flags: '-mtime [+-]N', en: 'data was last modified N*24 hours ago', fa: 'بر اساس تعداد روز از آخرین تغییر.' },
      { flags: '-perm [-/]MODE', en: 'permission bits are MODE', fa: 'بر اساس دسترسی عددی.' },
      { flags: '-path PATTERN', en: 'whole path matches PATTERN', fa: 'کل مسیر با الگو یکی باشد.' },
      { flags: '-empty', en: 'file or directory is empty', fa: 'فایل یا پوشهٔ خالی.' },
      { flags: '-not', en: 'negate the next test (also !)', fa: 'شرط بعدی را برعکس می‌کند.' },
      { flags: '-delete', en: 'delete files', fa: 'فایل‌های پیداشده را حذف می‌کند؛ با احتیاط.' },
      { flags: '-exec COMMAND', en: 'run COMMAND on each match, ended by \\; with {} as the file name', fa: 'روی هر نتیجه یک دستور اجرا می‌کند؛ {} جای نام فایل است و دستور با \\; تمام می‌شود.' },
    ],
    category: 'text',
    level: 'intermediate',
    module: 'm10',
    fa: { title: 'جست‌وجوی فایل‌ها', desc: 'در یک پوشه و همهٔ زیرپوشه‌هایش دنبال فایل می‌گردد؛ بر اساس نام، نوع، اندازه یا مالک. find نام فایل را می‌گردد و grep متن داخل فایل را.' },
    examples: [
      { cmd: 'find . -name "*.txt"', fa: 'همهٔ فایل‌های txt در مسیر جاری' },
      { cmd: 'find /etc -name hosts', fa: 'پیدا کردن فایل hosts در /etc' },
      { cmd: 'find . -type d', fa: 'فقط پوشه‌ها' },
    ],
    mistakes: [
      { wrong: 'find *.txt', fa: 'اول محل جست‌وجو را بگو، بعد شرط را: find . -name "*.txt"' },
      { wrong: 'find . -name *.txt', fa: 'الگو را داخل نقل‌قول بگذار؛ وگرنه پوسته پیش از find ستاره را باز می‌کند.' },
    ],
    related: ['grep', 'ls', 'tree'],
    run: runFind,
  },
]
