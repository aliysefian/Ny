import { cn } from '@/lib/utils'

/** Poster for a video: the real thumbnail if provided, otherwise a plain branded placeholder (no fake imagery). */
export function VideoPoster({ title, thumbnail, className }: { title: string; thumbnail?: string; className?: string }) {
  if (thumbnail) {
    return <img src={thumbnail} alt="" loading="lazy" decoding="async" className={cn('size-full object-cover', className)} />
  }
  return (
    <div aria-hidden className={cn('flex size-full items-end bg-inverse p-4', className)}>
      <span className="line-clamp-2 text-sm font-bold text-inverse-ink/90">{title}</span>
    </div>
  )
}
