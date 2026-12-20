/**
 * Static prerendering. Run after `vite build`:  tsx scripts/prerender.ts [distDir]
 *
 * For every route of the site this writes <dist>/<route>/index.html containing the fully rendered page
 * (real text, unique <title>, description, canonical URL, social tags, structured data). The browser then
 * hydrates it. Static hosts that cannot rewrite URLs to the app shell (S3-style object storage) need a real
 * file per URL, and search engines get the content without having to run JavaScript.
 *
 * Also writes 404.html (set it as the error document of the bucket) and sitemap.xml.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import { renderHeadHtml, escapeHtml, pageUrl, type HeadData } from '../src/lib/seo.ts'

const dist = resolve(process.argv[2] ?? 'dist')
const ssrDir = resolve('node_modules/.cache/prerender')

const START = '<!--SEO:START-->'
const END = '<!--SEO:END-->'

await build({
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.tsx', outDir: ssrDir, emptyOutDir: true, copyPublicDir: false, sourcemap: false },
})
// Mirrors the exports of src/entry-server.tsx (not imported by type: that would pull the whole app into this tsconfig).
const server = (await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href)) as {
  site: { url?: string }
  siteRoutes: () => { path: string; indexable: boolean; lastmod?: string }[]
  renderPage: (path: string) => Promise<{ html: string; head: HeadData }>
}

const template = await readFile(join(dist, 'index.html'), 'utf8')
const from = template.indexOf(START)
const to = template.indexOf(END)
if (from < 0 || to < from || !template.includes('<div id="root"></div>')) {
  throw new Error('dist/index.html must contain the SEO markers and an empty <div id="root"></div> (is it already prerendered?)')
}
const siteUrl = server.site.url

/** `clientOnly`: the HTML is only a placeholder for crawlers; the browser renders the real route from scratch instead of hydrating. */
function fill(page: { html: string; head: HeadData }, clientOnly = false) {
  return (template.slice(0, from) + renderHeadHtml(page.head, siteUrl) + template.slice(to + END.length)).replace(
    '<div id="root"></div>',
    () => `<div id="root"${clientOnly ? ' data-render="client"' : ''}>${page.html}</div>`,
  )
}

const fileFor = (path: string) => (path === '/' ? join(dist, 'index.html') : join(dist, path, 'index.html'))
async function write(file: string, content: string) {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, content)
}

const routes = server.siteRoutes()
const started = Date.now()
// Sequential on purpose: each render takes a few milliseconds and errors stay readable.
for (const route of routes) {
  const page = await server.renderPage(route.path)
  if (page.head.noindex === route.indexable) {
    throw new Error(`${route.path}: routes say indexable=${route.indexable} but the page declares noindex=${page.head.noindex}`)
  }
  await write(fileFor(route.path), fill(page))
}

// Error document: rendered by the catch-all route, so it is the "not found" page with noindex.
const notFound = await server.renderPage('/page-not-found')
if (!notFound.head.noindex) throw new Error('the 404 page must be noindex')
// The error document is served for ANY unknown URL, so the browser must not try to hydrate it as if it were this page.
await write(join(dist, '404.html'), fill(notFound, true))

if (siteUrl) {
  const urls = routes
    .filter((r) => r.indexable)
    .map((r) => `  <url><loc>${escapeHtml(pageUrl(siteUrl, r.path))}</loc>${r.lastmod ? `<lastmod>${r.lastmod}</lastmod>` : ''}</url>`)
  await write(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
} else {
  console.warn('⚠ SITE_URL is not set (and content/site.yaml has no url): canonical links, social URLs and sitemap.xml were skipped.')
}

await rm(ssrDir, { recursive: true, force: true })
console.log(`prerendered ${routes.length} pages + 404.html${siteUrl ? ' + sitemap.xml' : ''} in ${((Date.now() - started) / 1000).toFixed(1)}s`)
