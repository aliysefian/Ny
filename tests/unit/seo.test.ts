import { describe, expect, it } from 'vitest'
import { siteRoutes } from '@/app/site-routes'
import { renderPage } from '@/entry-server'
import { applyHead, clip, escapeHtml, headTags, isoDuration, pageUrl, renderHeadHtml, type HeadData } from '@/lib/seo'

const head: HeadData = { title: 'درس | سایت', description: 'توضیح "ویژه" <b>', path: '/courses/10/x', noindex: false, ogType: 'article' }

describe('seo helpers', () => {
  it('builds page URLs with a trailing slash under the site root', () => {
    expect(pageUrl('https://a.ir/', '/')).toBe('https://a.ir/')
    expect(pageUrl('https://a.ir/', '/courses/10')).toBe('https://a.ir/courses/10/')
    expect(pageUrl('https://a.ir/base/', '/courses/10/')).toBe('https://a.ir/base/courses/10/')
  })
  it('clips text at a word boundary and never exceeds the limit', () => {
    expect(clip('کوتاه', 160)).toBe('کوتاه')
    const long = 'کلمه '.repeat(60)
    const out = clip(long, 100)
    expect(out.length).toBeLessThanOrEqual(100)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })
  it('formats ISO 8601 durations', () => {
    expect(isoDuration('12:30')).toBe('PT12M30S')
    expect(isoDuration('5:00')).toBe('PT5M')
    expect(isoDuration('1:02:03')).toBe('PT1H2M3S')
    expect(isoDuration('abc')).toBeUndefined()
  })
  it('emits canonical, og:url and image only when the public URL is known, and escapes values', () => {
    const without = renderHeadHtml(head, undefined)
    expect(without).not.toContain('canonical')
    expect(without).not.toContain('og:image')
    expect(without).toContain('content="توضیح &quot;ویژه&quot; &lt;b&gt;"')
    const withUrl = renderHeadHtml(head, 'https://a.ir/')
    expect(withUrl).toContain('<link rel="canonical" href="https://a.ir/courses/10/x/" />')
    expect(withUrl).toContain('<meta property="og:image" content="https://a.ir/og-image.png" />')
    expect(escapeHtml(`<a href="x">&`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;')
  })
  it('noindex pages have robots and no canonical', () => {
    const tags = headTags({ ...head, noindex: true }, 'https://a.ir/')
    expect(tags.some((t) => t.attrs.name === 'robots')).toBe(true)
    expect(tags.some((t) => t.attrs.rel === 'canonical')).toBe(false)
    expect(tags.some((t) => t.attrs.property === 'og:url')).toBe(false)
  })
  it('updates the live document and removes tags the next page does not have', () => {
    applyHead(document, { ...head, noindex: true }, 'https://a.ir/')
    expect(document.title).toBe('درس | سایت')
    expect(document.head.querySelector('meta[name="robots"]')).not.toBeNull()
    applyHead(document, { ...head, title: 'دیگر', path: '/b' }, 'https://a.ir/')
    expect(document.title).toBe('دیگر')
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull()
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://a.ir/b/')
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
  })
})

describe('site routes + prerender', () => {
  const routes = siteRoutes()
  it('lists every URL once and keeps personal pages out of the index', () => {
    const paths = routes.map((r) => r.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toContain('/')
    expect(paths).toContain('/courses/10/basic-technical-knowledge/3/binary-numbers')
    expect(paths).toContain('/courses/10/basic-technical-knowledge/3')
    expect(routes.filter((r) => !r.indexable).map((r) => r.path).sort()).toEqual(['/my-learning', '/search'])
  })
  it('renders every route with its own metadata and no errors', async () => {
    const titles = new Set<string>()
    for (const route of routes) {
      const { html, head: h } = await renderPage(route.path)
      expect(h.path, route.path).toBe(route.path)
      expect(h.noindex, route.path).toBe(!route.indexable)
      expect(html, route.path).toContain('<h1')
      if (route.indexable) {
        expect(titles.has(h.title), `duplicate title ${h.title}`).toBe(false)
        titles.add(h.title)
      }
    }
  })
  it('renders unknown URLs as a noindex not-found page', async () => {
    const { html, head: h } = await renderPage('/does/not/exist')
    expect(h.noindex).toBe(true)
    expect(html).toContain('پیدا نشد')
  })
})
