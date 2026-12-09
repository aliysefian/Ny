export function CodeBlock({ code, language }: { code: string; language?: string }) {
  return (
    <pre dir="ltr" className="code-block" aria-label={language ? `کد ${language}` : 'کد'} tabIndex={0}>
      <code>{code.replace(/\n$/, '')}</code>
    </pre>
  )
}
