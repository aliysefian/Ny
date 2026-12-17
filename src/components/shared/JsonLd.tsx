/** Structured data for search engines. Rendered in the page body (Google reads JSON-LD anywhere), so it hydrates and disappears with the page. */
export function JsonLd({ data }: { data: Record<string, unknown> | undefined }) {
  if (!data) return null
  return (
    <script
      type="application/ld+json"
      // "<" is escaped so content can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c') }}
    />
  )
}
