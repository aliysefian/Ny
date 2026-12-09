import { ExternalLink, Play, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { aparatEmbedUrl, aparatWatchUrl, parseAparat } from '@/lib/aparat'
import { asset } from '@/lib/utils'
import { VideoPoster } from './VideoPoster'

const LOAD_TIMEOUT_MS = 15000

/**
 * Click-to-load Aparat player. Nothing is requested from Aparat until the student presses play,
 * and the official embed URL is the only thing we ever load.
 */
export function AparatPlayer({ aparat, title, thumbnail }: { aparat: string; title: string; thumbnail?: string }) {
  const hash = parseAparat(aparat)
  const [started, setStarted] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!started || loaded) return
    const t = setTimeout(() => setFailed(true), LOAD_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [started, loaded])

  if (!hash) return null
  const watch = aparatWatchUrl(hash)

  return (
    <div>
      <div className="relative aspect-video w-full overflow-hidden rounded-md bg-code-bg">
        {!started ? (
          <button
            type="button"
            onClick={() => setStarted(true)}
            className="group absolute inset-0 grid place-items-center text-white"
            aria-label={`پخش ویدیو: ${title}`}
          >
            <VideoPoster title={title} thumbnail={thumbnail ? asset(thumbnail) : undefined} className="absolute inset-0" />
            <span className="relative grid size-16 place-items-center rounded-full bg-primary text-white shadow-[var(--shadow-overlay)] group-hover:bg-primary-dark">
              <Play aria-hidden className="size-7 ms-[-3px]" fill="currentColor" />
            </span>
          </button>
        ) : failed && !loaded ? (
          <div role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            <div>
              <TriangleAlert aria-hidden className="mx-auto mb-2 size-8 text-accent" />
              <p className="font-bold">پخش‌کنندهٔ آپارات بارگذاری نشد.</p>
              <p className="mt-1 text-sm text-white/85">اینترنتت را بررسی کن یا ویدیو را مستقیم در آپارات ببین.</p>
            </div>
          </div>
        ) : (
          <iframe
            src={aparatEmbedUrl(hash)}
            title={title}
            loading="lazy"
            allowFullScreen
            onLoad={() => setLoaded(true)}
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <p>این ویدیو از سرویس آپارات پخش می‌شود. با زدن دکمهٔ پخش، اطلاعات پخش از آپارات بارگذاری می‌شود.</p>
        <Button asChild variant="secondary" size="sm">
          <a href={watch} target="_blank" rel="noopener noreferrer">
            مشاهده در آپارات <ExternalLink aria-hidden />
          </a>
        </Button>
      </div>
    </div>
  )
}
