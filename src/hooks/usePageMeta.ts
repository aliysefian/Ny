import { useEffect } from 'react'
import { site } from '@/content'

/** Sets the document title and description for the current route (client-side). */
export function usePageMeta(title?: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${site.title}` : site.title
    const meta = document.querySelector('meta[name="description"]')
    meta?.setAttribute('content', description ?? site.description)
  }, [title, description])
}
