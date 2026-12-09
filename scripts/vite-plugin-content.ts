import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { loadContent } from './lib/content-loader.ts'

const VIRTUAL = 'virtual:content'
const RESOLVED = '\0' + VIRTUAL

/**
 * Exposes validated content as `import content from 'virtual:content'`
 * and emits robots.txt / sitemap.xml when the public site URL is known.
 */
export function contentPlugin(): Plugin {
  const contentDir = resolve(process.env.CONTENT_DIR ?? 'content')
  const publicDir = resolve(process.env.PUBLIC_DIR ?? 'public')
  let siteUrl = process.env.SITE_URL?.replace(/\/?$/, '/')

  return {
    name: 'ny-content',
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null
      const { bundle, errors, warnings } = loadContent({ contentDir, publicDir })
      for (const w of warnings) this.warn(`${w.file}: ${w.message}`)
      if (errors.length) {
        this.error(`محتوای نامعتبر:\n${errors.map((e) => `  • ${e.file}: ${e.message}`).join('\n')}`)
      }
      siteUrl ??= bundle.site.url?.replace(/\/?$/, '/')
      return `export default ${JSON.stringify(bundle)}`
    },
    configureServer(server) {
      server.watcher.add(contentDir)
      const reload = (file: string) => {
        if (!file.startsWith(contentDir)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('change', reload).on('add', reload).on('unlink', reload)
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const url = siteUrl
        const social = url
          ? `<meta property="og:url" content="${url}" />\n    <meta property="og:image" content="${url}og-image.png" />\n    <meta name="twitter:image" content="${url}og-image.png" />`
          : ''
        return html.replace('<!--SOCIAL_URLS-->', social)
      },
    },
    generateBundle() {
      const url = siteUrl
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n${url ? `\nSitemap: ${url}sitemap.xml\n` : ''}`,
      })
      if (url) {
        // The app uses hash routes, which search engines treat as one page, so only the root is listed.
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}</loc></url>\n</urlset>\n`,
        })
      }
    },
  }
}
