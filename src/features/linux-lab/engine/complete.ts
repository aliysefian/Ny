import { commands, getCommand } from './commands'
import { FsError } from './fs'
import type { Machine } from './machine'
import { collate } from './util'

export interface Completion {
  /** The whole input line after completing. */
  line: string
  cursor: number
  /** All possibilities, for showing a list after a second Tab. */
  options: string[]
}

const DIRECTORIES_ONLY = new Set(['cd', 'rmdir'])
const NAMES_COMMANDS = new Set(['man', 'which', 'type', 'help', 'sudo'])
const quote = (s: string) => s.replace(/[\s'"\\$&;|<>()*?[\]#`!]/g, '\\$&')

function commonPrefix(list: string[]): string {
  let prefix = list[0] ?? ''
  for (const s of list) while (!s.startsWith(prefix)) prefix = prefix.slice(0, -1)
  return prefix
}

/** Tab completion of the word before the cursor: command names first, then files and directories. */
export function complete(m: Machine, line: string, cursor: number): Completion {
  const before = line.slice(0, cursor)
  const after = line.slice(cursor)
  // The current word, allowing for backslash-escaped spaces and an opening quote.
  const word = /(?:[^\s'"\\|&;<>]|\\.|"[^"]*"?|'[^']*'?)*$/.exec(before)![0]
  const head = before.slice(0, before.length - word.length)
  const q = /^["']/.exec(word)?.[0] ?? ''
  const plain = q ? word.slice(1) : word.replace(/\\(.)/g, '$1')
  const words = head.split(/[|&;]/).at(-1)!.trim().split(/\s+/).filter(Boolean)
  const command = words[0] === 'sudo' && words.length > 1 ? words[1]! : (words[0] ?? '')
  const nameOnly = !plain.includes('/') && !/[<>]\s*$/.test(head) && (words.length === 0 || (words.length === 1 && NAMES_COMMANDS.has(words[0]!)))

  let base = ''
  let found: { name: string; dir: boolean }[]
  if (nameOnly) {
    const known = commands.filter((c) => c.builtin || m.resolveCommand(c.name, m.session, m.access().cred, false).path)
    const names = words[0] === 'help' ? known.filter((c) => c.builtin).map((c) => c.name) : known.map((c) => c.name)
    found = [...new Set([...names, ...(words.length ? [] : Object.keys(m.session.aliases))])].filter((n) => n.startsWith(plain)).map((name) => ({ name, dir: false }))
  } else {
    const slash = plain.lastIndexOf('/')
    base = plain.slice(0, slash + 1)
    const part = plain.slice(slash + 1)
    const dirPath = base.replace(/^~(?=\/)/, m.session.env.HOME ?? '/') || '.'
    const a = m.access()
    try {
      const onlyDirs = DIRECTORIES_ONLY.has(getCommand(command)?.name ?? '')
      found = m.fs
        .list(m.fs.stat(dirPath, a), a)
        .filter((n) => n.name.startsWith(part) && (part.startsWith('.') || !n.name.startsWith('.')))
        .map((n) => ({ name: n.name, dir: (n.type === 'symlink' ? m.fs.peek(`${m.fs.pathOf(n)}`) : n)?.type === 'directory' }))
        .filter((n) => !onlyDirs || n.dir)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      found = []
    }
  }
  found.sort((x, y) => collate(x.name, y.name))
  const options = found.map((f) => f.name + (f.dir ? '/' : ''))
  if (!found.length) return { line, cursor, options }
  const single = found.length === 1
  const text = base + commonPrefix(found.map((f) => f.name))
  const keepTilde = /^~\//.test(text) && !q ? '~' : ''
  const rendered = q ? q + text : keepTilde + quote(text.slice(keepTilde.length))
  const tail = single ? (found[0]!.dir ? '/' : `${q} `) : ''
  const next = head + rendered + tail
  return { line: next + after, cursor: next.length, options }
}
