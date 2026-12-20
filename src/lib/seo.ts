/**
 * Search-engine metadata shared by the browser (usePageMeta) and the build-time prerenderer
 * (scripts/prerender.ts). Pure functions only: no React, no DOM, no Node APIs.
 */

export interface HeadData {
  /** Full document title, already including the site name. */
  title: string
  description: string
  /** Router path of the page ("/courses/10"), without the deployment base. */
  path: string
  /** Pages with personal or empty content (search, my-learning, 404) are kept out of the index. */
  noindex: boolean
  ogType: 'website' | 'article' | 'video.other'
  /** Path inside public/ of a page-specific social image; the site-wide og-image.png is the default. */
  image?: string
}

export interface HeadTag {
  tag: 'title' | 'meta' | 'link'
  attrs: Record<string, string>
  text?: string
}

export const DEFAULT_OG_IMAGE = 'og-image.png'

/** Public URL of a router path. `siteUrl` ends with "/". Pages are served as <path>/index.html, so URLs end with "/". */
export function pageUrl(siteUrl: string, path: string): string {
  const clean = path.replace(/^\/+/, '').replace(/\/+$/, '')
  return clean ? `${siteUrl}${clean}/` : siteUrl
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** One-line, length-limited text for meta descriptions (cuts at a word boundary). */
export function clip(text: string, max = 160): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s،,.:؛-]+$/, '')}…`
}

/** "12:30" → "PT12M30S", "1:02:03" → "PT1H2M3S" (ISO 8601, used by VideoObject). */
export function isoDuration(text: string): string | undefined {
  const parts = text.split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n)) || parts.length < 2 || parts.length > 3) return undefined
  const [h, m, s] = parts.length === 3 ? parts : [0, parts[0]!, parts[1]!]
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || !(h || m) ? `${s}S` : ''}`
}

export function headTags(head: HeadData, siteUrl: string | undefined): HeadTag[] {
  const url = siteUrl ? pageUrl(siteUrl, head.path) : undefined
  const image = siteUrl ? `${siteUrl}${head.image ?? DEFAULT_OG_IMAGE}` : undefined
  const tags: HeadTag[] = [
    { tag: 'title', attrs: {}, text: head.title },
    { tag: 'meta', attrs: { name: 'description', content: head.description } },
  ]
  if (head.noindex) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, follow' } })
  else if (url) tags.push({ tag: 'link', attrs: { rel: 'canonical', href: url } })
  tags.push(
    { tag: 'meta', attrs: { property: 'og:type', content: head.ogType } },
    { tag: 'meta', attrs: { property: 'og:title', content: head.title } },
    { tag: 'meta', attrs: { property: 'og:description', content: head.description } },
  )
  if (url && !head.noindex) tags.push({ tag: 'meta', attrs: { property: 'og:url', content: url } })
  if (image) tags.push({ tag: 'meta', attrs: { property: 'og:image', content: image } })
  tags.push(
    { tag: 'meta', attrs: { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' } },
    { tag: 'meta', attrs: { name: 'twitter:title', content: head.title } },
    { tag: 'meta', attrs: { name: 'twitter:description', content: head.description } },
  )
  if (image) tags.push({ tag: 'meta', attrs: { name: 'twitter:image', content: image } })
  return tags
}

/** Selector that identifies the same logical tag in an existing document. */
export function tagSelector(t: HeadTag): string {
  if (t.tag === 'title') return 'title'
  if (t.attrs.name) return `meta[name="${t.attrs.name}"]`
  if (t.attrs.property) return `meta[property="${t.attrs.property}"]`
  return `link[rel="${t.attrs.rel}"]`
}

/** Tags that exist only on some pages and must be removed when a page does not have them. */
export const OPTIONAL_SELECTORS = [
  'meta[name="robots"]',
  'link[rel="canonical"]',
  'meta[property="og:url"]',
  'meta[property="og:image"]',
  'meta[name="twitter:image"]',
]

export function renderHeadHtml(head: HeadData, siteUrl: string | undefined): string {
  return headTags(head, siteUrl)
    .map((t) => {
      if (t.tag === 'title') return `<title>${escapeHtml(t.text ?? '')}</title>`
      const attrs = Object.entries(t.attrs)
        .map(([k, v]) => `${k}="${escapeHtml(v)}"`)
        .join(' ')
      return `<${t.tag} ${attrs} />`
    })
    .join('\n    ')
}

/** Applies the tags to the live document (client-side navigation). */
export function applyHead(doc: Document, head: HeadData, siteUrl: string | undefined) {
  const tags = headTags(head, siteUrl)
  const wanted = new Set(tags.map(tagSelector))
  for (const sel of OPTIONAL_SELECTORS) if (!wanted.has(sel)) doc.head.querySelector(sel)?.remove()
  for (const t of tags) {
    const sel = tagSelector(t)
    let el = doc.head.querySelector(sel)
    if (!el) {
      el = doc.createElement(t.tag)
      doc.head.appendChild(el)
    }
    for (const [k, v] of Object.entries(t.attrs)) el.setAttribute(k, v)
    if (t.tag === 'title') el.textContent = t.text ?? ''
  }
}
