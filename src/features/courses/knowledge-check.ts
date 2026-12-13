/**
 * Inline knowledge checks authored in lesson markdown:
 *
 * > [!خودآزمایی] عدد `1011` در مبنای ده چند است؟
 * > - [ ] ۹
 * > - [x] ۱۱
 * > - [ ] ۱۳
 * >
 * > توضیح: ۸ + ۲ + ۱ = ۱۱
 *
 * The block is a normal GFM blockquote (so it degrades to readable text anywhere else),
 * but LessonBody lifts it out of the markdown and renders an interactive question instead.
 */
export interface KnowledgeCheck {
  question: string
  options: { text: string; correct: boolean }[]
  explanation?: string
}

export type LessonSegment = { kind: 'markdown'; text: string } | { kind: 'check'; check: KnowledgeCheck }

const MARKER = /^\s*>\s*\[!(?:خودآزمایی|خود آزمایی|check|quiz)\][ \t]*(.*)$/i
const OPTION = /^\s*[-*]\s*\[( |x|X|✓)\]\s+(.*)$/
const EXPLANATION = /^(?:توضیح|پاسخ|explanation)\s*[:：]\s*(.*)$/i

const stripQuote = (line: string) => line.replace(/^\s*>\s?/, '')

/** Parses the lines of one blockquote (already confirmed to start with the marker). */
export function parseKnowledgeCheck(lines: string[]): KnowledgeCheck | null {
  const first = MARKER.exec(lines[0] ?? '')
  if (!first) return null
  const questionParts: string[] = [first[1]!.trim()]
  const options: KnowledgeCheck['options'] = []
  const explanationParts: string[] = []
  let seenOption = false
  for (const raw of lines.slice(1)) {
    const line = stripQuote(raw)
    const opt = OPTION.exec(line)
    if (opt) {
      seenOption = true
      options.push({ text: opt[2]!.trim(), correct: opt[1] !== ' ' })
      continue
    }
    if (!line.trim()) continue
    if (!seenOption) questionParts.push(line.trim())
    else {
      const ex = EXPLANATION.exec(line.trim())
      explanationParts.push(ex ? ex[1]!.trim() : line.trim())
    }
  }
  const question = questionParts.filter(Boolean).join(' ')
  if (!question || options.length < 2 || !options.some((o) => o.correct)) return null
  return { question, options, explanation: explanationParts.join(' ').trim() || undefined }
}

/** Splits lesson markdown into plain markdown runs and knowledge checks. Fenced code is left untouched. */
export function splitLessonBody(markdown: string): LessonSegment[] {
  const lines = markdown.split('\n')
  const segments: LessonSegment[] = []
  let buffer: string[] = []
  let inFence = false
  const flush = () => {
    const text = buffer.join('\n')
    if (text.trim()) segments.push({ kind: 'markdown', text })
    buffer = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    if (!inFence && MARKER.test(line)) {
      let j = i
      const block: string[] = []
      while (j < lines.length && /^\s*>/.test(lines[j]!)) block.push(lines[j++]!)
      const check = parseKnowledgeCheck(block)
      if (check) {
        flush()
        segments.push({ kind: 'check', check })
        i = j - 1
        continue
      }
    }
    buffer.push(line)
  }
  flush()
  return segments
}
