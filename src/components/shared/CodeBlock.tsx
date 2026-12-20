import { Check, Copy } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'

const languageLabels: Record<string, string> = {
  text: 'متن',
  bat: 'Command Prompt',
  cmd: 'Command Prompt',
  sh: 'Shell',
  bash: 'Bash',
  py: 'Python',
  python: 'Python',
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  html: 'HTML',
  css: 'CSS',
  sql: 'SQL',
  json: 'JSON',
  yaml: 'YAML',
}

const noSubscription = () => () => {}
const clipboardAvailable = () => Boolean(navigator.clipboard?.writeText)
const noClipboard = () => false

/** Copyable, always-LTR code block. No highlighting library: the text stays plain and selectable. */
export function CodeBlock({ code, language, className }: { code: string; language?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const text = code.replace(/\n$/, '')
  // No copy button in prerendered HTML: availability is only known in the browser (it appears right after hydration).
  const canCopy = useSyncExternalStore(noSubscription, clipboardAvailable, noClipboard)

  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(t)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  const label = language ? (languageLabels[language.toLowerCase()] ?? language) : undefined
  const ariaLanguage = language ? `کد ${language}` : 'کد'

  return (
    <div className={cn('group relative', className)}>
      {(label || canCopy) && (
        <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-2" dir="ltr">
          <span className="rounded-xs px-1.5 font-mono text-[0.7rem] tracking-wide text-code-ink/70 uppercase">{label}</span>
          {canCopy && (
            <button
              type="button"
              onClick={copy}
              aria-label={`کپی ${ariaLanguage}`}
              className="inline-flex min-h-8 items-center gap-1 rounded-sm border border-code-ink/20 bg-code-bg px-2 font-sans text-xs text-code-ink transition-colors hover:border-code-ink/50 focus-visible:outline-accent"
            >
              {state === 'copied' ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
              {state === 'copied' ? 'کپی شد' : state === 'failed' ? 'کپی نشد' : 'کپی'}
            </button>
          )}
        </div>
      )}
      <pre dir="ltr" className={cn('code-block', (label || canCopy) && 'pt-11')} aria-label={ariaLanguage} tabIndex={0}>
        <code>{text}</code>
      </pre>
      <span role="status" className="sr-only">
        {state === 'copied' ? 'کد کپی شد.' : state === 'failed' ? 'کپی انجام نشد؛ متن را دستی انتخاب و کپی کن.' : ''}
      </span>
    </div>
  )
}
