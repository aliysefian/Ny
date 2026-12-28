import { Fragment, type ReactNode } from 'react'

/** Lesson text with `code` and **bold**. Everything is rendered as text, never as HTML. */
export function RichText({ children }: { children: string }): ReactNode {
  return children.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => {
    if (part.startsWith('`') && part.length > 2) return <code key={i} className="rounded-xs bg-primary-soft px-1 text-[0.88em] text-primary-dark">{part.slice(1, -1)}</code>
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    return part
  })
}

// A Latin word (with everything glued to it), then further words that look like part of the same command.
const PART = '[^\\s\\u0600-\\u06ff«»،؛؟\\u200c]'
const LATIN = new RegExp(`((?:[~/.$-]|\\b)?[A-Za-z0-9_]${PART}*(?: +[-+~./$>|&"'A-Za-z0-9_]${PART}*)*)`)

/** Splits off closing punctuation that belongs to the Persian sentence, but keeps balanced brackets such as $(date). */
function trim(run: string): [string, string] {
  let end = run.length
  while (end > 0) {
    const c = run[end - 1]!
    const body = run.slice(0, end)
    const unbalanced = c === ')' && body.split(')').length > body.split('(').length
    if (!unbalanced && !(/[.:,;!]/.test(c) && !/(^|[\s/])\.{1,2}$/.test(body))) break
    end--
  }
  return [run.slice(0, end), run.slice(end)]
}

/** Persian sentences that mention commands: isolates every Latin run so its words keep their left-to-right order. */
export function Mixed({ children }: { children: string }): ReactNode {
  return children.split(LATIN).map((part, i) => {
    if (i % 2 === 0) return part
    const [run, rest] = trim(part)
    return <Fragment key={i}><bdi dir="ltr">{run}</bdi>{rest}</Fragment>
  })
}
