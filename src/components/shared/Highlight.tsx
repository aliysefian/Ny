import { normalizePersian } from '@/lib/persian'

/** Highlights the first normalised match of `query` in `text` (Persian/Arabic variants aware). */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = normalizePersian(query)
  if (!q) return <>{text}</>
  // Normalisation is length-preserving per code unit except ZWNJ→space, which is also 1 char.
  const index = normalizePersian(text).indexOf(q)
  if (index < 0 || normalizePersian(text).length !== text.length) return <>{text}</>
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-xs bg-accent-soft px-0.5 text-ink underline decoration-accent decoration-2 underline-offset-4">
        {text.slice(index, index + q.length)}
      </mark>
      {text.slice(index + q.length)}
    </>
  )
}
