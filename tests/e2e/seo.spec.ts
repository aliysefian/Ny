import type { APIResponse } from '@playwright/test'
import { expect, test } from './fixtures'
import { watchConsole } from './helpers'

// The e2e builds use SITE_URL=https://learn.example.test/ (root) and .../learn-site/ (sub-path), see playwright.config.ts.
const SITE = 'https://learn.example.test/'

const meta = (html: string, re: RegExp) => html.match(re)?.[1]
const titleOf = (html: string) => meta(html, /<title>([^<]*)<\/title>/)
const canonicalOf = (html: string) => meta(html, /<link rel="canonical" href="([^"]*)"/)
const descriptionOf = (html: string) => meta(html, /<meta name="description" content="([^"]*)"/)

async function sitemapPaths(request: { get: (url: string) => Promise<APIResponse> }, base = '/') {
  const xml = await (await request.get(`${base}sitemap.xml`)).text()
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!)
  return { locs, paths: locs.map((l) => new URL(l).pathname) }
}

test.describe('search engine optimisation', () => {
  test('every page is served as its own prerendered HTML with a unique title and canonical URL', async ({ request }) => {
    const { locs, paths } = await sitemapPaths(request)
    expect(paths.length).toBeGreaterThan(40)
    const titles = new Map<string, string>()
    for (const [i, path] of paths.entries()) {
      const res = await request.get(path)
      expect(res.status(), path).toBe(200)
      const html = await res.text()
      expect(canonicalOf(html), path).toBe(locs[i])
      expect(html, path).not.toContain('name="robots"')
      expect(html, path).toMatch(/<h1[^>]*>[^<]+/) // real content, not an empty app shell
      const title = titleOf(html)!
      expect(title, path).toBeTruthy()
      expect(titles.get(title), `duplicate title "${title}" on ${path} and ${titles.get(title)}`).toBeUndefined()
      titles.set(title, path)
      expect(descriptionOf(html), path).toBeTruthy()
    }
  })

  test('lesson pages carry their own metadata and structured data', async ({ request }) => {
    const html = await (await request.get('/courses/12/network-hardware/1/ipv4-subnet-basics/')).text()
    expect(canonicalOf(html)).toBe(`${SITE}courses/12/network-hardware/1/ipv4-subnet-basics/`)
    expect(titleOf(html)).toContain('| آموزش کامپیوتر با ناهید یوسفیان')
    expect(meta(html, /<meta property="og:image" content="([^"]*)"/)).toBe(`${SITE}og-image.png`)
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map((m) => JSON.parse(m[1]!))
    const types = blocks.map((b) => b['@type'])
    expect(types).toContain('LearningResource')
    expect(types).toContain('BreadcrumbList')
    const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList')
    expect(crumbs.itemListElement.at(-1).item).toBe(`${SITE}courses/12/network-hardware/1/ipv4-subnet-basics/`)
  })

  test('home page declares the WebSite and the social preview image exists', async ({ request }) => {
    const html = await (await request.get('/')).text()
    expect(html).toContain('"@type":"WebSite"')
    expect((await request.get('/og-image.png')).status()).toBe(200)
  })

  test('search, personal and unknown pages are noindex and out of the sitemap', async ({ request }) => {
    const { paths } = await sitemapPaths(request)
    for (const path of ['/search/', '/my-learning/']) {
      const res = await request.get(path)
      expect(res.status()).toBe(200) // must still load on refresh
      const html = await res.text()
      expect(html, path).toContain('<meta name="robots" content="noindex, follow" />')
      expect(canonicalOf(html), path).toBeUndefined()
      expect(paths).not.toContain(path)
    }
    const missing = await request.get('/courses/10/no-such-course/')
    expect(missing.status()).toBe(404)
    expect(await missing.text()).toContain('noindex')
  })

  test('robots.txt points to the sitemap, which only lists indexable pages on the public domain', async ({ request }) => {
    expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${SITE}sitemap.xml`)
    const { locs } = await sitemapPaths(request)
    expect(locs.every((l) => l.startsWith(SITE))).toBe(true)
    expect(new Set(locs).size).toBe(locs.length)
  })

  test('URLs without a trailing slash and old #/ links keep working', async ({ page }) => {
    await page.goto('/courses/10/basic-technical-knowledge')
    await expect(page.getByRole('heading', { level: 1, name: 'دانش فنی پایه' })).toBeVisible()
    await page.goto('/#/courses/10/basic-technical-knowledge')
    await expect(page).toHaveURL(/\/courses\/10\/basic-technical-knowledge\/?$/)
    await expect(page.getByRole('heading', { level: 1, name: 'دانش فنی پایه' })).toBeVisible()
    await page.goto('/#/search?q=ip')
    await expect(page).toHaveURL(/\/search\/?\?q=ip$/)
  })

  test('unknown URLs show the not-found page with a 404 status', async ({ page }) => {
    const res = await page.goto('/nope/nothing')
    expect(res?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1, name: 'صفحه پیدا نشد' })).toBeVisible()
    // An unknown id under a real route is handled by that route's own not-found state.
    await page.goto('/courses/10/does-not-exist')
    await expect(page.getByRole('heading', { level: 1, name: 'درس پیدا نشد' })).toBeVisible()
  })

  test('every prerendered page hydrates without errors', async ({ page, request }) => {
    test.slow()
    const { paths } = await sitemapPaths(request)
    const c = watchConsole(page)
    for (const path of [...paths, '/search/', '/my-learning/']) {
      await page.goto(path)
      await expect(page.locator('h1').first()).toBeVisible()
      await page.waitForLoadState('networkidle')
    }
    c.expectClean()
  })

  test('client-side navigation updates title, canonical and robots', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'منوی اصلی' }).getByRole('link', { name: 'تمرین‌ها' }).click()
    await expect(page).toHaveTitle(/^تمرین‌های عملی \|/)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}exercises/`)
    await page.goto('/my-learning')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  })

  test('sub-path deployment: canonical URLs, sitemap and links include the base path', async ({ page, request }) => {
    const html = await (await request.get('/learn-site/exercises/python-hello/')).text()
    expect(canonicalOf(html)).toBe(`${SITE}learn-site/exercises/python-hello/`)
    const { locs, paths } = await sitemapPaths(request, '/learn-site/')
    expect(locs).toContain(`${SITE}learn-site/exercises/python-hello/`)
    expect(paths.every((p) => p.startsWith('/learn-site/'))).toBe(true)
    // Stylesheet/script URLs of a deep page must be absolute under the base, or the page would be unstyled.
    expect(html).toMatch(/src="\/learn-site\/assets\/index-[^"]+\.js"/)
    const c = watchConsole(page)
    await page.goto('/learn-site/courses/10/basic-technical-knowledge/3/binary-numbers/')
    await expect(page.getByRole('heading', { level: 1, name: 'سیستم اعداد دودویی' })).toBeVisible()
    await page.getByRole('navigation', { name: 'منوی اصلی' }).getByRole('link', { name: 'تمرین‌ها' }).click()
    await expect(page).toHaveURL(/\/learn-site\/exercises\/?$/)
    c.expectClean()
  })
})
