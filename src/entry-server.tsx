/** Server entry used only by scripts/prerender.ts (built with `vite build --ssr`). */
import { prerender } from 'react-dom/static'
import { StaticRouter } from 'react-router'
import { AppRoutes, routerBasename } from '@/app/App'
import { siteRoutes } from '@/app/site-routes'
import { site } from '@/content'
import { HeadContext, type HeadCollector } from '@/hooks/usePageMeta'
import type { HeadData } from '@/lib/seo'

export { siteRoutes, site }
export const basename = routerBasename

export interface RenderedPage {
  html: string
  head: HeadData
}

/** Renders one router path (without the deployment base) to HTML and returns the metadata its page declared. */
export async function renderPage(path: string): Promise<RenderedPage> {
  const declared: { head?: HeadData } = {}
  const collector: HeadCollector = { set: (head) => void (declared.head = head) }
  const errors: unknown[] = []
  const { prelude } = await prerender(
    <HeadContext.Provider value={collector}>
      <StaticRouter location={`${routerBasename}${path}`} basename={routerBasename || undefined}>
        <AppRoutes />
      </StaticRouter>
    </HeadContext.Provider>,
    { onError: (e) => void errors.push(e) },
  )
  const html = await new Response(prelude).text()
  if (errors.length) {
    throw new Error(`prerender of ${path} failed: ${errors.map((e) => (e instanceof Error ? e.message : String(e))).join('; ')}`)
  }
  if (!declared.head) throw new Error(`prerender of ${path}: the page did not call usePageMeta`)
  return { html, head: declared.head }
}
