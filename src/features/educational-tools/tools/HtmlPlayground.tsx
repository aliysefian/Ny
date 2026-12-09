import { RotateCcw } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/button'

const examples = [
  {
    id: 'hello',
    label: 'سلام دنیا',
    html: '<h1>سلام!</h1>\n<p>این اولین صفحهٔ من است.</p>',
    css: 'body {\n  font-family: sans-serif;\n  padding: 16px;\n}\nh1 {\n  color: #245b50;\n}',
  },
  {
    id: 'list',
    label: 'فهرست و پیوند',
    html: '<h2>درس‌های من</h2>\n<ul>\n  <li>شبکه</li>\n  <li>برنامه‌نویسی</li>\n  <li>طراحی وب</li>\n</ul>\n<a href="#">یک پیوند نمونه</a>',
    css: 'body { font-family: sans-serif; padding: 16px; }\nli { margin-block: 6px; }\na { color: #7a5410; }',
  },
  {
    id: 'box',
    label: 'کادر و فاصله',
    html: '<div class="box">\n  <p>padding داخل کادر است.</p>\n</div>\n<div class="box second">\n  <p>margin بیرون کادر است.</p>\n</div>',
    css: 'body { font-family: sans-serif; padding: 16px; }\n.box {\n  border: 2px solid #245b50;\n  padding: 20px;\n  margin-bottom: 8px;\n}\n.second {\n  margin-top: 32px;\n  background: #f6ecd9;\n}',
  },
]

const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:"

/** Scripts, forms, popups, storage and network are all blocked: sandbox="" plus a restrictive CSP. */
export function buildSrcDoc(html: string, css: string) {
  return `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><style>${css.replace(/<\/style/gi, '')}</style></head><body>${html}</body></html>`
}

export default function HtmlPlayground() {
  const [exampleId, setExampleId] = useState(examples[0]!.id)
  const [html, setHtml] = useState(examples[0]!.html)
  const [css, setCss] = useState(examples[0]!.css)
  const [doc, setDoc] = useState(() => buildSrcDoc(html, css))
  const id = useId()

  useEffect(() => {
    const t = setTimeout(() => setDoc(buildSrcDoc(html, css)), 250)
    return () => clearTimeout(t)
  }, [html, css])

  const load = (exId: string) => {
    const ex = examples.find((e) => e.id === exId)!
    setExampleId(exId)
    setHtml(ex.html)
    setCss(ex.css)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1 sm:flex-none">
          <label htmlFor={`${id}-ex`} className="mb-1 block font-bold">مثال آماده</label>
          <select id={`${id}-ex`} className="field" value={exampleId} onChange={(e) => load(e.target.value)}>
            {examples.map((e) => (
              <option key={e.id} value={e.id}>{e.label}</option>
            ))}
          </select>
        </div>
        <Button variant="secondary" onClick={() => load(exampleId)}>
          <RotateCcw aria-hidden /> بازنشانی
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label htmlFor={`${id}-html`} className="mb-1 block font-bold">HTML</label>
            <textarea id={`${id}-html`} dir="ltr" spellCheck={false} rows={9} className="field ltr min-h-44 resize-y font-mono text-sm leading-6" value={html} onChange={(e) => setHtml(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`${id}-css`} className="mb-1 block font-bold">CSS</label>
            <textarea id={`${id}-css`} dir="ltr" spellCheck={false} rows={9} className="field ltr min-h-44 resize-y font-mono text-sm leading-6" value={css} onChange={(e) => setCss(e.target.value)} />
          </div>
        </div>
        <div>
          <p className="mb-1 font-bold" id={`${id}-prev`}>پیش‌نمایش</p>
          <iframe title="پیش‌نمایش HTML و CSS" aria-labelledby={`${id}-prev`} sandbox="" srcDoc={doc} className="h-[28rem] w-full rounded-md border border-line-strong bg-white" />
          <p className="mt-2 text-sm text-muted">برای امنیت، اجرای جاوااسکریپت و ارتباط با اینترنت در این پیش‌نمایش بسته است. کدت جایی ذخیره یا ارسال نمی‌شود.</p>
        </div>
      </div>
    </div>
  )
}
