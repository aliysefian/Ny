import { createContext, useContext, useEffect } from 'react'
import { useLocation } from 'react-router'
import { site } from '@/content'
import { applyHead, type HeadData } from '@/lib/seo'

/** During the build, scripts/prerender.ts provides a collector so the page's metadata can be written into the static <head>. */
export interface HeadCollector {
  set(head: HeadData): void
}
export const HeadContext = createContext<HeadCollector | null>(null)

export interface PageMetaOptions {
  noindex?: boolean
  ogType?: HeadData['ogType']
  /** Path inside public/ (e.g. images/thumb.png) used as the social preview image. */
  image?: string
}

/**
 * Sets the title, description, canonical URL and social tags of the current route.
 * In the browser it updates the live <head>; while prerendering it fills the collector instead.
 */
export function usePageMeta(title?: string, description?: string, options: PageMetaOptions = {}) {
  const { pathname } = useLocation()
  const collector = useContext(HeadContext)
  const head: HeadData = {
    title: title ? `${title} | ${site.title}` : site.title,
    description: description ?? site.description,
    path: pathname,
    noindex: options.noindex ?? false,
    ogType: options.ogType ?? 'website',
    image: options.image,
  }
  collector?.set(head)

  const { title: t, description: d, path, noindex, ogType, image } = head
  useEffect(() => {
    applyHead(document, { title: t, description: d, path, noindex, ogType, image }, site.url)
  }, [t, d, path, noindex, ogType, image])
}
