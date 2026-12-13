/** Heading extraction + slugs shared by the lesson table of contents and the rendered markdown headings. */

export interface TocHeading {
  id: string
  text: string
  level: 2 | 3
}

/** Persian-friendly slug: letters and digits of any script stay, everything else becomes a dash. */
export function slugify(text: string): string {
  return text
    .normalize('NFC')
    .replace(/‌/g, '-') // ZWNJ → separator so «درس‌ها» stays readable in the URL
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'section'
}

/** Returns unique ids for repeated headings: "x", "x-2", "x-3". */
export function createSlugger() {
  const seen = new Map<string, number>()
  return (text: string) => {
    const base = slugify(text)
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return n === 1 ? base : `${base}-${n}`
  }
}

/** Strips inline markdown so the heading text matches what the renderer shows. */
export const headingText = (raw: string) =>
  raw
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/\s+#+\s*$/, '')
    .trim()

/** Collects h2/h3 headings from markdown, skipping fenced code blocks. */
export function extractHeadings(markdown: string): TocHeading[] {
  const slug = createSlugger()
  const out: TocHeading[] = []
  let fence: string | null = null
  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = /^\s*(```+|~~~+)/.exec(line)
    if (fenceMatch) {
      const mark = fenceMatch[1]!
      if (!fence) fence = mark
      else if (mark[0] === fence[0] && mark.length >= fence.length) fence = null
      continue
    }
    if (fence) continue
    const m = /^(#{2,3})\s+(.+?)\s*$/.exec(line)
    if (!m) continue
    const text = headingText(m[2]!)
    if (!text) continue
    out.push({ id: slug(text), text, level: m[1]!.length as 2 | 3 })
  }
  return out
}
