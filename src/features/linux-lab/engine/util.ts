import { FsError, type FsCode } from './fs'
import type { Ctx, Gen, IssueKind } from './types'

/** File name order of an en_US Linux system: letters first, case and punctuation only break ties. */
export function collate(a: string, b: string): number {
  const key = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase()
  const [x, y] = [key(a), key(b)]
  if (x !== y) return x < y ? -1 : 1
  const lower = (s: string) => s.toLowerCase()
  if (lower(a) !== lower(b)) return lower(a) < lower(b) ? -1 : 1
  // Lower case sorts before upper case.
  return a === b ? 0 : a > b ? -1 : 1
}

const KINDS: Partial<Record<FsCode, IssueKind>> = {
  ENOENT: 'not-found',
  EACCES: 'permission',
  EPERM: 'permission',
  ENOTDIR: 'not-directory',
  EISDIR: 'is-directory',
  EEXIST: 'exists',
  ENOTEMPTY: 'not-empty',
  ENOSPC: 'limit',
  EFBIG: 'limit',
}
export const issueKind = (code: FsCode): IssueKind => KINDS[code] ?? 'other'

/** Runs a filesystem action; on failure prints "<cmd>: <what>: <reason>" and returns false. */
export function attempt(ctx: Ctx, what: string, path: string, action: () => void): boolean {
  try {
    action()
    return true
  } catch (e) {
    if (!(e instanceof FsError)) throw e
    ctx.fail(`${what}: ${e.message}`, issueKind(e.code), path)
    return false
  }
}

/** The complete standard input; lines typed on the keyboard are collected until Ctrl+D. */
export function* readStdin(ctx: Ctx): Gen<string> {
  if (ctx.stdin !== null) return ctx.stdin
  let text = ''
  for (;;) {
    const line = yield { type: 'input', prompt: '', secret: false }
    if (line === null) return text
    text += `${line}\n`
  }
}

/** Reads the file operands ("-" or none means standard input). Unreadable files are reported and skipped. */
export function* readInputs(ctx: Ctx, files: string[]): Gen<{ inputs: { name: string; text: string }[]; ok: boolean }> {
  const inputs: { name: string; text: string }[] = []
  let ok = true
  for (const name of files.length ? files : ['-']) {
    if (name === '-') inputs.push({ name: files.length ? 'standard input' : '-', text: yield* readStdin(ctx) })
    else if (!attempt(ctx, name, name, () => inputs.push({ name, text: ctx.m.fs.read(name, ctx.a) }))) ok = false
  }
  return { inputs, ok }
}

export const splitLines = (text: string): string[] => {
  if (!text) return []
  const lines = text.split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines
}
export const joinLines = (lines: string[]) => lines.map((l) => `${l}\n`).join('')

/** Bytes as 1.5K, 4.0K, 12M (ls -lh, du -h, df -h, free -h). */
export function humanSize(bytes: number, suffix = ''): string {
  if (bytes < 1024) return `${bytes}${suffix && bytes ? 'B' : ''}`
  let n = bytes
  let i = -1
  while (n >= 1024 && i < 3) {
    n /= 1024
    i++
  }
  return `${n < 10 ? (Math.ceil(n * 10 - 1e-9) / 10).toFixed(1) : Math.ceil(n - 1e-9)}${'KMGT'[i]}${suffix}`
}

export const pad = (n: number, width = 2) => String(n).padStart(width, '0')
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function zone(d: Date): string {
  const off = -d.getTimezoneOffset()
  return `${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}${pad(Math.abs(off) % 60)}`
}

/** Shell quoting used when names are listed on a terminal: 'my file.txt'. */
export const quoteName = (name: string) => (/^[\w@%+=:,./\-\u0080-\uffff]+$/.test(name) ? name : name.includes("'") ? `"${name}"` : `'${name}'`)

/** Exact operand count check. Returns an exit code when wrong, otherwise null. */
export function operands(ctx: Ctx, min: number, max = Infinity): number | null {
  const hint = `\nTry '${ctx.def.name} --help' for more information.`
  if (ctx.args.length < min) {
    const code = ctx.def.usageExit ?? 1
    return ctx.args.length ? ctx.fail(`missing operand after ‘${ctx.args.at(-1)}’${hint}`, 'missing-operand', undefined, code) : ctx.fail(`missing operand${hint}`, 'missing-operand', undefined, code)
  }
  if (ctx.args.length > max) return ctx.fail(`extra operand ‘${ctx.args[max]}’${hint}`, 'extra-operand', ctx.args[max], ctx.def.usageExit ?? 1)
  return null
}

/** Looks up a name chosen by the student without ever reaching JavaScript's built-in object properties. */
export const own = <T>(record: Record<string, T>, name: string): T | undefined => (Object.hasOwn(record, name) ? record[name] : undefined)
