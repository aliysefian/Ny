import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { loadContent } from './lib/content-loader.ts'

const VIRTUAL = 'virtual:content'
const RESOLVED = '\0' + VIRTUAL

/** "https://example.ir" → "https://example.ir/" (undefined stays undefined). */
export const withTrailingSlash = (url: string | undefined) => url?.replace(/\/?$/, '/')

/**
 * Exposes validated content as `import content from 'virtual:content'` and emits robots.txt.
 * The public site URL (SITE_URL env, else `url` in content/site.yaml) is injected into `site.url`;
 * sitemap.xml and the per-page <head> are produced by scripts/prerender.ts.
 */
export function contentPlugin(): Plugin {
  const contentDir = resolve(process.env.CONTENT_DIR ?? 'content')
  const publicDir = resolve(process.env.PUBLIC_DIR ?? 'public')
  const envUrl = withTrailingSlash(process.env.SITE_URL?.trim() || undefined)
  let siteUrl = envUrl
  let isSsrBuild = false

  return {
    name: 'ny-content',
    configResolved(config) {
      isSsrBuild = Boolean(config.build.ssr)
    },
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null
      const { bundle, errors, warnings } = loadContent({ contentDir, publicDir })
      for (const w of warnings) this.warn(`${w.file}: ${w.message}`)
      if (errors.length) {
        this.error(`محتوای نامعتبر:\n${errors.map((e) => `  • ${e.file}: ${e.message}`).join('\n')}`)
      }
      siteUrl = envUrl ?? withTrailingSlash(bundle.site.url)
      // Single source of truth for the public URL: the app and the prerenderer both read `site.url`.
      if (siteUrl) bundle.site.url = siteUrl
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
    generateBundle() {
      if (isSsrBuild) return
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}sitemap.xml\n` : ''}`,
      })
    },
  }
}
