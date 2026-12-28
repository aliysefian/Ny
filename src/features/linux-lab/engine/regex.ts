import { LIMITS } from './limits'

/*
 * Regular expressions for grep. JavaScript's own engine backtracks, so a pattern such as (a|aa)+$ typed by a
 * student could freeze the browser tab. This one walks all alternatives in step (a Thompson/Pike machine): time
 * grows with pattern × text, never exponentially, and matches are leftmost-longest as POSIX requires.
 */
type Test = (c: string) => boolean
type Assertion = '^' | '$' | 'b' | 'B' | '<' | '>'
type Node =
  | { t: 'char'; test: Test }
  | { t: 'assert'; kind: Assertion }
  | { t: 'seq'; items: Node[] }
  | { t: 'alt'; items: Node[] }
  | { t: 'repeat'; item: Node; min: number; max: number }
type Inst = { op: 'char'; test: Test } | { op: 'assert'; kind: Assertion } | { op: 'jump'; to: number[] } | { op: 'match' }

export type RegexMode = 'basic' | 'extended' | 'fixed'
export interface Match {
  index: number
  text: string
}
/** Bad or unsupported pattern; the message is what grep prints. */
export class RegexError extends Error {}

const MAX_PROGRAM = 1500
const MAX_STEPS = 30_000_000
const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}_]/u.test(c)
const CLASSES: Record<string, RegExp> = {
  alpha: /\p{L}/u, digit: /[0-9]/, alnum: /[\p{L}\p{N}]/u, upper: /\p{Lu}/u, lower: /\p{Ll}/u, space: /\s/, blank: /[ \t]/,
  punct: /[!-/:-@[-`{-~]/, xdigit: /[0-9A-Fa-f]/, print: /[^\p{Cc}]/u, graph: /[^\p{Cc}\s]/u, cntrl: /\p{Cc}/u,
}

function parsePattern(source: string, mode: RegexMode, fold: (c: string) => string): Node {
  const p = [...source]
  let i = 0
  const literal = (ch: string): Node => {
    const want = fold(ch)
    return { t: 'char', test: (c) => fold(c) === want }
  }
  if (mode === 'fixed') return { t: 'seq', items: p.map(literal) }
  const extended = mode === 'extended'
  /** Is the special symbol `s` here, in this dialect's spelling ( "(" or "\(" )? */
  const at = (s: string) => (extended ? p[i] === s : p[i] === '\\' && p[i + 1] === s)
  const width = extended ? 1 : 2

  const bracket = (): Node => {
    const open = i++
    const negate = p[i] === '^'
    if (negate) i++
    const tests: Test[] = []
    for (let first = true; first || p[i] !== ']'; first = false) {
      const c = p[i]
      if (c === undefined) throw new RegexError('Unmatched [, [^, [:, [., or [=')
      const named = c === '[' && p[i + 1] === ':' ? /^\[:(\w+):\]/.exec(p.slice(i, i + 12).join('')) : null
      if (named) {
        // Without case there is no difference between upper and lower.
        const re = CLASSES[fold('A') === 'a' && /^(upper|lower)$/.test(named[1]!) ? 'alpha' : named[1]!]
        if (!re) throw new RegexError('Invalid character class name')
        tests.push((x) => re.test(x))
        i += named[0].length
      } else if (p[i + 1] === '-' && p[i + 2] !== undefined && p[i + 2] !== ']') {
        const to = p[i + 2]!
        if (c.codePointAt(0)! > to.codePointAt(0)!) throw new RegexError('Invalid range end')
        const inside: Test = (x) => x.codePointAt(0)! >= c.codePointAt(0)! && x.codePointAt(0)! <= to.codePointAt(0)!
        tests.push((x) => inside(x) || (fold(x) !== x && inside(fold(x))) || (fold('A') === 'a' && inside(x.toUpperCase())))
        i += 3
      } else {
        tests.push((x) => fold(x) === fold(c))
        i++
      }
    }
    i++
    if (i <= open + 2) throw new RegexError('Unmatched [, [^, [:, [., or [=')
    return { t: 'char', test: (x) => tests.some((f) => f(x)) !== negate }
  }

  const bounds = (): { min: number; max: number } | null => {
    const m = (extended ? /^\{(\d*)(,?)(\d*)\}/ : /^\\\{(\d*)(,?)(\d*)\\\}/).exec(p.slice(i, i + 16).join(''))
    if (!m || (!m[1] && !m[2])) {
      if (extended) return null
      throw new RegexError('Invalid content of \\{\\}')
    }
    const min = Number(m[1] || 0)
    const max = m[2] ? (m[3] ? Number(m[3]) : Infinity) : min
    if (min > max || min > 255 || (max !== Infinity && max > 255)) throw new RegexError('Invalid content of \\{\\}')
    i += m[0].length
    return { min, max }
  }

  const atom = (first: boolean): Node => {
    if (at('(')) {
      i += width
      const inner = alternatives(true)
      if (!at(')')) throw new RegexError('Unmatched ( or \\(')
      i += width
      return inner
    }
    const c = p[i++]!
    if (c === '[') {
      i--
      return bracket()
    }
    if (c === '.') return { t: 'char', test: () => true }
    if (c === '^' && (extended || first)) return { t: 'assert', kind: '^' }
    if (c === '$' && (extended || i === p.length || (p[i] === '\\' && (p[i + 1] === ')' || p[i + 1] === '|')))) return { t: 'assert', kind: '$' }
    if (c !== '\\') return literal(c)
    const n = p[i++]
    if (n === undefined) throw new RegexError('Trailing backslash')
    if (n === 'w') return { t: 'char', test: isWord }
    if (n === 'W') return { t: 'char', test: (x) => !isWord(x) }
    if (n === 's') return { t: 'char', test: (x) => /\s/.test(x) }
    if (n === 'S') return { t: 'char', test: (x) => /\S/.test(x) }
    if (n === 'b' || n === 'B' || n === '<' || n === '>') return { t: 'assert', kind: n }
    if (/[1-9]/.test(n)) throw new RegexError('back-references are not supported in this simulator')
    return literal(n)
  }

  const sequence = (nested: boolean): Node => {
    const items: Node[] = []
    while (i < p.length && !at('|')) {
      if (at(')')) {
        if (nested) break
        // A lone ")" is an ordinary character in extended syntax.
        if (!extended) throw new RegexError('Unmatched ) or \\)')
      }
      // Extended syntax ignores a repeat sign with nothing before it; basic syntax takes it literally.
      if (extended && items.length === 0 && '*+?'.includes(p[i]!)) {
        i++
        continue
      }
      let node = atom(items.length === 0)
      const assertion = node.t === 'assert'
      for (;;) {
        if (assertion) {
          // Repeating a position changes nothing; "^*" in basic syntax is a literal star.
          if (!(extended ? '*+?'.includes(p[i] ?? ' ') : at('+') || at('?'))) break
          i += width
        } else if (p[i] === '*') {
          i++
          node = { t: 'repeat', item: node, min: 0, max: Infinity }
        } else if (at('+') || at('?')) {
          const plus = at('+')
          i += width
          node = { t: 'repeat', item: node, min: plus ? 1 : 0, max: plus ? Infinity : 1 }
        } else if (at('{')) {
          const b = bounds()
          if (!b) break
          node = { t: 'repeat', item: node, ...b }
        } else break
      }
      items.push(node)
    }
    return { t: 'seq', items }
  }
  const alternatives = (nested: boolean): Node => {
    const items = [sequence(nested)]
    while (at('|')) {
      i += width
      items.push(sequence(nested))
    }
    return items.length === 1 ? items[0]! : { t: 'alt', items }
  }
  return alternatives(false)
}

function compileNode(root: Node): Inst[] {
  const program: Inst[] = []
  const emit = (inst: Inst) => {
    if (program.length >= MAX_PROGRAM) throw new RegexError('pattern too complex for this simulator')
    return program.push(inst) - 1
  }
  const jump = () => {
    const inst = { op: 'jump' as const, to: [] as number[] }
    emit(inst)
    return inst.to
  }
  const add = (n: Node) => {
    if (n.t === 'char') emit({ op: 'char', test: n.test })
    else if (n.t === 'assert') emit({ op: 'assert', kind: n.kind })
    else if (n.t === 'seq') n.items.forEach(add)
    else if (n.t === 'alt') {
      const fork = jump()
      const ends: number[][] = []
      for (const item of n.items) {
        fork.push(program.length)
        add(item)
        ends.push(jump())
      }
      for (const e of ends) e.push(program.length)
    } else {
      for (let k = 0; k < n.min; k++) add(n.item)
      if (n.max === Infinity) {
        const start = program.length
        const loop = jump()
        loop.push(program.length)
        add(n.item)
        jump().push(start)
        loop.push(program.length)
      } else {
        const exits: number[][] = []
        for (let k = n.min; k < n.max; k++) {
          const skip = jump()
          skip.push(program.length)
          exits.push(skip)
          add(n.item)
        }
        for (const e of exits) e.push(program.length)
      }
    }
  }
  add(root)
  emit({ op: 'match' })
  return program
}

/** Returns a function that finds all non-overlapping matches in one line. */
export function compileRegex(pattern: string, mode: RegexMode, ignoreCase: boolean): (line: string) => Match[] {
  if (pattern.length > LIMITS.patternLength) throw new RegexError('pattern too long for this simulator')
  const program = compileNode(parsePattern(pattern, mode, ignoreCase ? (c) => c.toLowerCase() : (c) => c))
  const seen = new Int32Array(program.length)
  let step = 0
  let work = 0

  return (line) => {
    const chars = [...line]
    const offsets = [0]
    for (const c of chars) offsets.push(offsets.at(-1)! + c.length)
    const holds = (kind: Assertion, k: number) => {
      if (kind === '^') return k === 0
      if (kind === '$') return k === chars.length
      const [a, b] = [isWord(chars[k - 1]), isWord(chars[k])]
      return kind === 'b' ? a !== b : kind === 'B' ? a === b : kind === '<' ? !a && b : a && !b
    }

    const search = (from: number): { start: number; end: number } | null => {
      let best: { start: number; end: number } | null = null
      let threads: { pc: number; start: number }[] = []
      for (let k = from; k <= chars.length; k++) {
        const next: typeof threads = []
        step++
        // Threads stay ordered by where they started, so the first visit of an instruction is the leftmost one.
        const follow = (first: number, start: number) => {
          const stack = [first]
          while (stack.length) {
            const pc = stack.pop()!
            if (seen[pc] === step) continue
            seen[pc] = step
            if (++work > MAX_STEPS) throw new RegexError('pattern too complex for this simulator')
            const inst = program[pc]!
            if (inst.op === 'jump') stack.push(...inst.to)
            else if (inst.op === 'assert') {
              if (holds(inst.kind, k)) stack.push(pc + 1)
            } else if (inst.op === 'match') {
              if (!best || start < best.start || (start === best.start && k > best.end)) best = { start, end: k }
            } else next.push({ pc, start })
          }
        }
        for (const t of threads) follow(t.pc, t.start)
        if (!best) follow(0, k)
        const c = chars[k]
        if (c === undefined) break
        const found = best as { start: number } | null
        threads = []
        for (const t of next) {
          if (found && t.start > found.start) continue
          if (++work > MAX_STEPS) throw new RegexError('pattern too complex for this simulator')
          if ((program[t.pc] as { test: Test }).test(c)) threads.push({ pc: t.pc + 1, start: t.start })
        }
        if (found && !threads.length) break
      }
      return best
    }

    const out: Match[] = []
    for (let from = 0; from <= chars.length; ) {
      const m = search(from)
      if (!m) break
      out.push({ index: offsets[m.start]!, text: line.slice(offsets[m.start], offsets[m.end]) })
      from = m.end > m.start ? m.end : m.end + 1
    }
    return out
  }
}
