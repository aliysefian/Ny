import { LIMITS } from './limits'

/** One piece of a shell word. `q` marks quoted text: it is neither split nor treated as a wildcard. */
export type Part = { t: 'lit'; v: string; q: boolean } | { t: 'var'; name: string; q: boolean } | { t: 'cmd'; src: string; q: boolean }
export interface Word {
  parts: Part[]
  raw: string
}
export type Redirect = { fd: 0 | 1 | 2; op: '<' | '>' | '>>'; target: Word } | { fd: 1 | 2; op: 'dup'; to: 1 | 2 } | { fd: 'both'; op: '>' | '>>'; target: Word }
export interface SimpleCommand {
  assigns: { name: string; value: Word }[]
  words: Word[]
  redirects: Redirect[]
  raw: string
}
export interface ListItem {
  /** How this pipeline is connected to the previous one. */
  op: ';' | '&&' | '||'
  commands: SimpleCommand[]
  background: boolean
}

export class ShellSyntaxError extends Error {}
/** The line ends inside a quote or after a | or &&: a real shell would show "> " and wait for more. */
export class IncompleteInput extends Error {}

type Token = { k: 'word'; word: Word; start: number; end: number } | { k: 'op'; v: string; start: number; end: number } | { k: 'fd'; fd: 1 | 2 | 0; start: number; end: number }

const OPERATORS = ['&&', '||', '&>>', '&>', '>>', '<<', '>&', '|', '&', ';', '<', '>', '(', ')', '\n']

/** End index of a $( … ) body that starts at `i` (just after the opening parenthesis). */
function matchParen(src: string, i: number): number {
  let depth = 1
  let quote = ''
  for (; i < src.length; i++) {
    const c = src[i]!
    if (c === '\\' && quote !== "'") i++
    else if (quote) {
      if (c === quote) quote = ''
    } else if (c === "'" || c === '"') quote = c
    else if (c === '(') depth++
    else if (c === ')' && --depth === 0) return i
  }
  throw new IncompleteInput(')')
}

function lex(src: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const dollar = (q: boolean): Part | null => {
    const rest = src.slice(i)
    if (rest.startsWith('$(')) {
      if (rest.startsWith('$((')) throw new ShellSyntaxError('arithmetic expansion $(( )) is not supported in this simulator')
      const end = matchParen(src, i + 2)
      const part: Part = { t: 'cmd', src: src.slice(i + 2, end), q }
      i = end + 1
      return part
    }
    const m = /^\$(?:\{([A-Za-z_]\w*|[?$0-9#])\}|([A-Za-z_]\w*|[?$0-9#]))/.exec(rest)
    if (!m) {
      if (rest.startsWith('${')) throw new ShellSyntaxError(`${/^\$\{[^}]*\}?/.exec(rest)![0]}: bad substitution`)
      return null
    }
    i += m[0].length
    return { t: 'var', name: (m[1] ?? m[2])!, q }
  }
  while (i < src.length) {
    const c = src[i]!
    if (c === ' ' || c === '\t' || c === '\r') {
      i++
      continue
    }
    if (c === '\\' && src[i + 1] === '\n') {
      i += 2
      continue
    }
    if (c === '#') {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    const fd = /^([012])(?=[<>])/.exec(src.slice(i, i + 2))
    if (fd) {
      tokens.push({ k: 'fd', fd: Number(fd[1]) as 0 | 1 | 2, start: i, end: ++i })
      continue
    }
    const op = OPERATORS.find((o) => src.startsWith(o, i))
    if (op) {
      tokens.push({ k: 'op', v: op, start: i, end: (i += op.length) })
      continue
    }
    const start = i
    const parts: Part[] = []
    const lit = (v: string, q: boolean) => {
      const prev = parts.at(-1)
      if (prev?.t === 'lit' && prev.q === q) prev.v += v
      else parts.push({ t: 'lit', v, q })
    }
    while (i < src.length && !/[\s;&|<>()]/.test(src[i]!)) {
      const ch = src[i]!
      if (ch === '\\') {
        if (i + 1 >= src.length) throw new IncompleteInput('\\')
        if (src[i + 1] !== '\n') lit(src[i + 1]!, true)
        i += 2
      } else if (ch === "'") {
        const end = src.indexOf("'", i + 1)
        if (end < 0) throw new IncompleteInput("'")
        lit(src.slice(i + 1, end), true)
        i = end + 1
      } else if (ch === '"') {
        lit('', true)
        i++
        for (;;) {
          if (i >= src.length) throw new IncompleteInput('"')
          const d = src[i]!
          if (d === '"') break
          if (d === '\\' && i + 1 < src.length && '"\\$`\n'.includes(src[i + 1]!)) {
            if (src[i + 1] !== '\n') lit(src[i + 1]!, true)
            i += 2
          } else if (d === '$') {
            const part = dollar(true)
            if (part) parts.push(part)
            else {
              lit('$', true)
              i++
            }
          } else {
            lit(d, true)
            i++
          }
        }
        i++
      } else if (ch === '`') {
        const end = src.indexOf('`', i + 1)
        if (end < 0) throw new IncompleteInput('`')
        parts.push({ t: 'cmd', src: src.slice(i + 1, end), q: false })
        i = end + 1
      } else if (ch === '$') {
        const part = dollar(false)
        if (part) parts.push(part)
        else {
          lit('$', false)
          i++
        }
      } else {
        lit(ch, false)
        i++
      }
    }
    tokens.push({ k: 'word', word: { parts, raw: src.slice(start, i) }, start, end: i })
  }
  return tokens
}

const unexpected = (t: Token | undefined) =>
  new ShellSyntaxError(`syntax error near unexpected token \`${!t || (t.k === 'op' && t.v === '\n') ? 'newline' : t.k === 'word' ? t.word.raw : t.k === 'op' ? t.v : t.fd}'`)

const KEYWORDS = new Set(['if', 'for', 'while', 'until', 'case', 'function', 'select', '{', '[['])

/** Replaces aliases at command position, never expanding the same name twice in a row. */
function expandAliases(tokens: Token[], aliases: Record<string, string>): Token[] {
  const out: Token[] = []
  const expand = (list: Token[], used: Set<string>, start: boolean) => {
    let atCommand = start
    for (const t of list) {
      const name = t.k === 'word' ? t.word.raw : ''
      if (atCommand && t.k === 'word' && Object.hasOwn(aliases, name) && !used.has(name)) {
        // Splice the alias tokens in, but keep the typed position so error messages and traces show the original text.
        expand(lex(aliases[name]!).map((x) => ({ ...x, start: t.start, end: t.end })), new Set([...used, name]), true)
        atCommand = false
        continue
      }
      out.push(t)
      if (t.k === 'op') atCommand = ['|', '&&', '||', ';', '&', '\n'].includes(t.v)
      else if (t.k === 'word' && !/^[A-Za-z_]\w*=/.test(name)) atCommand = false
    }
  }
  expand(tokens, new Set(), true)
  return out
}

export function parse(src: string, aliases: Record<string, string> = {}): ListItem[] {
  const tokens = expandAliases(lex(src), aliases)
  const items: ListItem[] = []
  let i = 0
  let op: ListItem['op'] = ';'
  const isOp = (v: string) => {
    const t = tokens[i]
    return t?.k === 'op' && t.v === v
  }
  while (i < tokens.length) {
    if (isOp('\n')) {
      i++
      continue
    }
    const commands: SimpleCommand[] = []
    for (;;) {
      const cmd: SimpleCommand = { assigns: [], words: [], redirects: [], raw: '' }
      const first = tokens[i]
      let last = first
      for (;;) {
        const t = tokens[i]
        if (!t) break
        if (t.k === 'word') {
          const m = /^([A-Za-z_]\w*)=/.exec(t.word.raw)
          if (!cmd.words.length && m) {
            const [head, ...rest] = t.word.parts
            const value: Word = { raw: t.word.raw.slice(m[0].length), parts: [{ ...(head as Part & { t: 'lit' }), v: (head as Part & { t: 'lit' }).v.slice(m[0].length) }, ...rest] }
            cmd.assigns.push({ name: m[1]!, value })
          } else {
            if (!cmd.words.length && KEYWORDS.has(t.word.raw)) throw new ShellSyntaxError(`\`${t.word.raw}' blocks are not supported in this simulator`)
            cmd.words.push(t.word)
          }
          last = t
          i++
          continue
        }
        let fd: 0 | 1 | 2 | undefined
        let r: Token = t
        if (t.k === 'fd') {
          fd = t.fd
          r = tokens[++i]!
        }
        if (r.k !== 'op' || !['<', '>', '>>', '&>', '&>>', '>&', '<<'].includes(r.v)) break
        if (r.v === '<<') throw new ShellSyntaxError('here-documents (<<) are not supported in this simulator')
        const target = tokens[++i]
        if (!target || target.k !== 'word') throw unexpected(target)
        if (r.v === '>&') {
          if (!/^[12]$/.test(target.word.raw)) throw unexpected(target)
          cmd.redirects.push({ fd: (fd ?? 1) as 1 | 2, op: 'dup', to: Number(target.word.raw) as 1 | 2 })
        } else if (r.v === '&>' || r.v === '&>>') cmd.redirects.push({ fd: 'both', op: r.v === '&>' ? '>' : '>>', target: target.word })
        else cmd.redirects.push({ fd: fd ?? (r.v === '<' ? 0 : 1), op: r.v as '<' | '>' | '>>', target: target.word })
        last = target
        i++
      }
      if (!cmd.words.length && !cmd.assigns.length && !cmd.redirects.length) {
        // `cmd |` at the very end waits for more input; anything else is an error.
        if (i >= tokens.length && (commands.length || op !== ';')) throw new IncompleteInput('|')
        throw unexpected(tokens[i])
      }
      cmd.raw = src.slice(first!.start, last!.end)
      commands.push(cmd)
      if (!isOp('|')) break
      i++
      while (isOp('\n')) i++
    }
    const item: ListItem = { op, commands, background: false }
    items.push(item)
    op = ';'
    const t = tokens[i]
    if (!t) break
    if (t.k !== 'op' || !['&&', '||', ';', '&', '\n'].includes(t.v)) throw unexpected(t)
    i++
    if (t.v === '&') item.background = true
    if (t.v === '&&' || t.v === '||') {
      op = t.v
      while (isOp('\n')) i++
      if (i >= tokens.length) throw new IncompleteInput(t.v)
    }
  }
  return items
}

/** {a,b} and {1..5} on plain, unquoted words. */
export function expandBraces(word: Word): Word[] {
  const [p] = word.parts
  if (word.parts.length !== 1 || p?.t !== 'lit' || p.q || !p.v.includes('{')) return [word]
  const expand = (text: string): string[] => {
    for (let open = text.indexOf('{'); open >= 0; open = text.indexOf('{', open + 1)) {
      let depth = 0
      const cuts = [open]
      for (let i = open; i < text.length; i++) {
        if (text[i] === '{') depth++
        else if (text[i] === ',' && depth === 1) cuts.push(i)
        else if (text[i] === '}' && --depth === 0) {
          const body = text.slice(open + 1, i)
          const range = /^(-?\d{1,4})\.\.(-?\d{1,4})$/.exec(body)
          let options: string[] | null = null
          if (range) {
            const [a, b] = [Number(range[1]), Number(range[2])]
            options = Array.from({ length: Math.min(Math.abs(b - a) + 1, 1000) }, (_, n) => String(a + (b >= a ? n : -n)))
          } else if (cuts.length > 1) options = [...cuts, i].slice(1).map((end, n) => text.slice(cuts[n]! + 1, end))
          if (!options) break
          const tails = expand(text.slice(i + 1))
          const result: string[] = []
          for (const o of options) for (const head of expand(o)) for (const tail of tails) {
            if (result.length >= LIMITS.wordsPerCommand) return result
            result.push(text.slice(0, open) + head + tail)
          }
          return result
        }
      }
    }
    return [text]
  }
  return expand(p.v).map((v) => ({ raw: word.raw, parts: [{ t: 'lit', v, q: false }] }))
}
