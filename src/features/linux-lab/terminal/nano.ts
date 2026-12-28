/** Pure editing logic of the nano screen: no React, no DOM. */
export interface NanoState {
  text: string
  /** Text as last saved (or opened). */
  saved: string
  cursor: number
  /** Lines removed with ^K. */
  cut: string
  /** The previous action was ^K, so the next one adds to the cut buffer. */
  cutting: boolean
  path: string
  message: string
}

export const openNano = (path: string, content: string, note: string): NanoState => {
  // Like nano, the final line break of the file is not shown as an extra line.
  const text = content.replace(/\n$/, '')
  return { text, saved: text, cursor: 0, cut: '', cutting: false, path, message: note }
}
export const isModified = (s: NanoState) => s.text !== s.saved

export const typeText = (s: NanoState, text: string, cursor: number): NanoState => ({ ...s, text, cursor, cutting: false, message: '' })

const lineStart = (text: string, at: number) => text.lastIndexOf('\n', at - 1) + 1

/** ^K: removes the whole current line. Repeating it collects several lines. */
export function cutLine(s: NanoState): NanoState {
  const start = lineStart(s.text, s.cursor)
  const nl = s.text.indexOf('\n', start)
  const end = nl === -1 ? s.text.length : nl + 1
  const line = s.text.slice(start, end)
  if (!line) return { ...s, message: 'Nothing was cut' }
  const cut = (s.cutting ? s.cut : '') + (line.endsWith('\n') ? line : `${line}\n`)
  return { ...s, text: s.text.slice(0, start) + s.text.slice(end), cursor: start, cut, cutting: true, message: '' }
}

/** ^U: inserts the cut lines at the cursor. */
export function paste(s: NanoState): NanoState {
  if (!s.cut) return { ...s, message: 'Cutbuffer is empty' }
  // Pasting whole lines at the very end needs no extra break: saving adds the final one.
  const atEnd = s.cursor === s.text.length
  const piece = atEnd ? s.cut.replace(/\n$/, '') : s.cut
  const text = s.text.slice(0, s.cursor) + piece + s.text.slice(s.cursor)
  return { ...s, text, cursor: s.cursor + piece.length, cutting: false, message: '' }
}

/** ^W: next match after the cursor, wrapping around; upper and lower case are the same. */
export function find(s: NanoState, query: string): NanoState & { found: boolean } {
  if (!query) return { ...s, message: 'Cancelled', found: false }
  const hay = s.text.toLowerCase()
  const needle = query.toLowerCase()
  const next = hay.indexOf(needle, s.cursor + 1)
  const at = next === -1 ? hay.indexOf(needle) : next
  if (at === -1) return { ...s, message: `"${query}" not found`, found: false }
  return { ...s, cursor: at, cutting: false, message: next === -1 ? 'Search Wrapped' : '', found: true }
}

/** Cursor position as shown by ^C. */
export function position(s: NanoState): string {
  const lines = s.text.split('\n').length
  const line = s.text.slice(0, s.cursor).split('\n').length
  const col = s.cursor - lineStart(s.text, s.cursor) + 1
  return `line ${line}/${lines}, col ${col}, char ${s.cursor}/${s.text.length}`
}
