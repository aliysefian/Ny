/**
 * Shell wildcard matcher (* ? [abc] [!a-z], backslash quotes the next character).
 * Hand-written with a single backtrack point, so hostile patterns cannot blow up like a regular expression could.
 */
export function globMatch(pattern: string, text: string, ignoreCase = false): boolean {
  if (ignoreCase) return globMatch(pattern.toLowerCase(), text.toLowerCase())
  const p = [...pattern]
  const t = [...text]
  let i = 0
  let j = 0
  let starP = -1
  let starT = 0
  /** Matches one pattern element at p[i] against char c; returns the next pattern index or -1. */
  const one = (at: number, c: string): number => {
    const ch = p[at]
    if (ch === undefined) return -1
    if (ch === '?') return at + 1
    if (ch === '\\' && at + 1 < p.length) return p[at + 1] === c ? at + 2 : -1
    if (ch === '[') {
      let k = at + 1
      const negate = p[k] === '!' || p[k] === '^'
      if (negate) k++
      let hit = false
      const start = k
      for (; k < p.length && (p[k] !== ']' || k === start); k++) {
        if (p[k] === '\\' && k + 1 < p.length) k++
        const from = p[k]!
        if (p[k + 1] === '-' && p[k + 2] !== undefined && p[k + 2] !== ']') {
          if (from <= c && c <= p[k + 2]!) hit = true
          k += 2
        } else if (from === c) hit = true
      }
      if (k < p.length) return hit !== negate ? k + 1 : -1
    }
    return ch === c ? at + 1 : -1
  }
  while (j < t.length) {
    if (p[i] === '*') {
      starP = i++
      starT = j
      continue
    }
    const next = one(i, t[j]!)
    if (next >= 0) {
      i = next
      j++
    } else if (starP >= 0) {
      i = starP + 1
      j = ++starT
    } else return false
  }
  while (p[i] === '*') i++
  return i === p.length
}

export const hasGlob = (pattern: string) => /(^|[^\\])(\\\\)*[*?[]/.test(pattern)
export const unescapeGlob = (pattern: string) => pattern.replace(/\\(.)/gs, '$1')
export const escapeGlob = (text: string) => text.replace(/[*?[\]\\]/g, '\\$&')
