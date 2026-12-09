/**
 * Aparat helpers. Only the official embed format is produced; no private API is used.
 * Accepted inputs: a bare video hash, a watch URL (aparat.com/v/HASH) or an official embed URL.
 */
const HASH = /^[A-Za-z0-9]{3,24}$/

export function parseAparat(input: string): string | null {
  const value = input.trim()
  if (HASH.test(value)) return value
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (url.hostname !== 'www.aparat.com' && url.hostname !== 'aparat.com') return null
  const watch = url.pathname.match(/^\/v\/([A-Za-z0-9]{3,24})\/?$/)
  if (watch?.[1]) return watch[1]
  const embed = url.pathname.match(/^\/video\/video\/embed\/videohash\/([A-Za-z0-9]{3,24})(?:\/|$)/)
  if (embed?.[1]) return embed[1]
  return null
}

export const aparatEmbedUrl = (hash: string) =>
  `https://www.aparat.com/video/video/embed/videohash/${hash}/vt/frame`

export const aparatWatchUrl = (hash: string) => `https://www.aparat.com/v/${hash}`
