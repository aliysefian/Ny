import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import { EducationalCallout, parseCalloutMarker } from '@/components/educational/EducationalCallout'
import { createSlugger } from '@/features/courses/toc'
import { cn } from '@/lib/utils'
import { CodeBlock } from './CodeBlock'

interface HastNode {
  type: string
  tagName?: string
  value?: string
  properties?: { className?: string[] | string }
  children?: HastNode[]
}

const hastText = (node: HastNode | undefined): string =>
  !node ? '' : node.type === 'text' ? (node.value ?? '') : (node.children ?? []).map(hastText).join('')

/** First string inside the first <p> of a blockquote (where a `[!marker]` would live). */
function firstParagraph(children: ReactNode): { p: ReactElement<{ children?: ReactNode }>; text: string; index: number } | null {
  const list = Children.toArray(children)
  for (let i = 0; i < list.length; i++) {
    const el = list[i]
    if (typeof el === 'string') {
      if (el.trim()) return null
      continue
    }
    if (!isValidElement<{ children?: ReactNode }>(el)) return null
    if (el.type !== 'p') return null
    const inner = Children.toArray(el.props.children)
    const first = inner[0]
    return typeof first === 'string' ? { p: el, text: first, index: i } : null
  }
  return null
}

const Blockquote = ({ children }: { children?: ReactNode }) => {
  const found = firstParagraph(children)
  const parsed = found ? parseCalloutMarker(found.text) : null
  if (!found || !parsed) return <blockquote>{children}</blockquote>
  const list = Children.toArray(children)
  const inner = Children.toArray(found.p.props.children)
  const restInner = [parsed.rest, ...inner.slice(1)].filter((x) => !(typeof x === 'string' && !x.trim()))
  const body = [...list.slice(0, found.index), ...(restInner.length ? [cloneElement(found.p, { key: 'first' }, ...restInner)] : []), ...list.slice(found.index + 1)]
  return (
    <EducationalCallout type={parsed.type} title={parsed.title}>
      {body}
    </EducationalCallout>
  )
}

const Pre = ({ node, children }: { node?: HastNode; children?: ReactNode }) => {
  const codeNode = node?.children?.find((c) => c.tagName === 'code')
  if (!codeNode) return <pre dir="ltr">{children}</pre>
  const cls = codeNode.properties?.className
  const classes = Array.isArray(cls) ? cls : typeof cls === 'string' ? cls.split(' ') : []
  const language = classes.find((c) => c.startsWith('language-'))?.slice('language-'.length)
  return <CodeBlock code={hastText(codeNode)} language={language} />
}

const base: Components = {
  a: ({ href, children }) => {
    const external = href?.startsWith('http')
    return (
      <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {children}
      </a>
    )
  },
  table: ({ children }) => (
    <div className="md-table-wrap" tabIndex={0} role="region" aria-label="جدول">
      <table>{children}</table>
    </div>
  ),
  pre: Pre as Components['pre'],
  blockquote: Blockquote,
  img: ({ src, alt }) => <img src={src} alt={alt ?? ''} loading="lazy" />,
}

const inlineComponents: Components = { ...base, p: ({ children }) => <>{children}</> }

/** h2/h3 get stable ids (same slugs as extractHeadings) so the table of contents can link to them. */
function withHeadingIds(slug: ReturnType<typeof createSlugger> = createSlugger()): Components {
  const heading = (Tag: 'h2' | 'h3') => {
    const H = ({ node, children }: { node?: HastNode; children?: ReactNode }) => (
      <Tag id={slug(hastText(node))} tabIndex={-1} className="focus:outline-none">
        {children}
      </Tag>
    )
    return H as Components['h2']
  }
  return { ...base, h2: heading('h2'), h3: heading('h3') }
}

/** Markdown is always sanitised (rehype-sanitize default schema): no raw HTML or scripts. */
export function Markdown({ children, inline = false, className, slugger }: { children: string; inline?: boolean; className?: string; slugger?: ReturnType<typeof createSlugger> }) {
  const Wrapper = inline ? 'span' : 'div'
  // A fresh slugger on every render keeps ids deterministic (the counter must restart with the document);
  // LessonBody passes a shared one so ids stay unique across its segments.
  const components = inline ? inlineComponents : withHeadingIds(slugger)
  return (
    <Wrapper className={cn(!inline && 'md', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={components}>
        {children}
      </ReactMarkdown>
    </Wrapper>
  )
}
