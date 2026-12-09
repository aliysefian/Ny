import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'

const components: Components = {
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
  pre: ({ children }) => <pre dir="ltr">{children}</pre>,
  img: ({ src, alt }) => <img src={src} alt={alt ?? ''} loading="lazy" />,
}

const inlineComponents: Components = { ...components, p: ({ children }) => <>{children}</> }

/** Markdown is always sanitised (rehype-sanitize default schema): no raw HTML or scripts. */
export function Markdown({ children, inline = false, className }: { children: string; inline?: boolean; className?: string }) {
  const Wrapper = inline ? 'span' : 'div'
  return (
    <Wrapper className={cn(!inline && 'md', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={inline ? inlineComponents : components}>
        {children}
      </ReactMarkdown>
    </Wrapper>
  )
}
