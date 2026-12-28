/** Terminal styling. Commands may only produce SGR colours; every other escape sequence is dropped before rendering. */
const ESC = '\u001b'
const wrap = (code: string) => (s: string) => (s ? `${ESC}[${code}m${s}${ESC}[0m` : s)
export const color = {
  bold: wrap('1'),
  dir: wrap('1;34'),
  exec: wrap('1;32'),
  link: wrap('1;36'),
  match: wrap('1;31'),
  file: wrap('35'),
  user: wrap('1;32'),
  inverse: wrap('7'),
}

export interface Segment {
  text: string
  /** Space-separated class names (t-bold, t-c1 … t-c7, t-inverse). */
  className: string
}

// CSI, OSC and two-character escapes, plus control characters other than tab and newline.
// eslint-disable-next-line no-control-regex
const ESCAPES = /\u001b\[([0-9;]*)m|\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)?|\u001b.?|[\u0000-\u0008\u000b-\u001a\u001c-\u001f\u007f]/g

export function stripAnsi(text: string): string {
  return text.replace(ESCAPES, '')
}

export function parseAnsi(line: string): Segment[] {
  const out: Segment[] = []
  let bold = false
  let inverse = false
  let fg = 0
  let last = 0
  const push = (text: string) => {
    if (!text) return
    const className = [bold && 't-bold', inverse && 't-inverse', fg && `t-c${fg}`].filter(Boolean).join(' ')
    out.push({ text, className })
  }
  for (const m of line.matchAll(ESCAPES)) {
    push(line.slice(last, m.index))
    last = m.index + m[0].length
    if (m[1] === undefined) continue
    for (const code of (m[1] || '0').split(';').map(Number)) {
      if (code === 0) [bold, inverse, fg] = [false, false, 0]
      else if (code === 1) bold = true
      else if (code === 7) inverse = true
      else if (code === 22) bold = false
      else if (code === 27) inverse = false
      else if (code === 39) fg = 0
      else if (code >= 31 && code <= 37) fg = code - 30
      else if (code >= 91 && code <= 97) fg = code - 90
    }
  }
  push(line.slice(last))
  return out
}
