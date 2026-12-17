import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Section } from '@/components/educational/Section'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/shared/Markdown'
import { MetaLine } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { SaveButton } from '@/components/shared/SaveButton'
import { content, getCourse, getVideo, moduleTitle, pick, getExercise, getLesson, getResource } from '@/content'
import { RelatedContent } from '@/features/courses/RelatedContent'
import { AparatPlayer } from '@/features/videos/AparatPlayer'
import { learning, useLearning } from '@/features/learning-progress/store'
import { gradeLabel } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { JsonLd } from '@/components/shared/JsonLd'
import { videoLd } from '@/lib/jsonld'
import { clip } from '@/lib/seo'
import { plainText } from '@/lib/text'

export default function VideoPage() {
  const { video: id } = useParams()
  const video = id ? getVideo(id) : undefined
  const { progress } = useLearning()
  useVisit('video', video?.id)
  const metaCourse = video ? getCourse(video.course) : undefined
  const description = video
    ? video.objectives.length
      ? clip(`در این ویدیو: ${video.objectives.join('، ')}`)
      : clip(plainText(video.body)) || `ویدیوی آموزشی «${video.title}»${metaCourse ? ` از درس ${metaCourse.title}` : ''}، ${gradeLabel(video.grade)}`
    : undefined
  usePageMeta(video?.title, description, { ogType: 'video.other', image: video?.thumbnail })
  if (!video) return <NotFoundPage what="ویدیو" />

  const course = getCourse(video.course)
  const siblings = content.videos.filter((v) => v.course === video.course).sort((a, b) => a.module - b.module)
  const index = siblings.findIndex((v) => v.id === video.id)
  const prev = siblings[index - 1]
  const next = siblings[index + 1]
  const done = progress.completedVideos.includes(video.id)
  const lessons = pick(video.lessons, getLesson)

  return (
    <>
      <JsonLd data={videoLd(video, routes.video(video.id), description ?? video.title)} />
      <PageHeader
        title={video.title}
        eyebrow={course ? `${gradeLabel(video.grade)} · ${course.title}` : undefined}
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'ویدیوها', to: routes.videos() }, { label: video.title }]}
        actions={<SaveButton kind="savedVideos" id={video.id} label={video.title} />}
      >
        <div className="mt-3">
          <MetaLine items={[course && moduleTitle(course, video.module), video.duration && `مدت: ${toPersianDigits(video.duration)}`]} />
        </div>
      </PageHeader>
      <div className="container-page grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-10">
          <AparatPlayer aparat={video.aparat} title={video.title} thumbnail={video.thumbnail} />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant={done ? 'secondary' : 'primary'} aria-pressed={done} onClick={() => learning.toggleVideoDone(video.id)}>
              <Check aria-hidden />
              {done ? 'دیده شد (برای برگرداندن بزن)' : 'این ویدیو را دیدم'}
            </Button>
            <p className="text-sm text-muted">این دکمه را خودت می‌زنی؛ سایت نمی‌تواند بفهمد ویدیو را تا آخر دیده‌ای یا نه.</p>
          </div>
          {video.body && (
            <section aria-labelledby="desc">
              <h2 id="desc" className="mb-2 text-xl font-extrabold">دربارهٔ این ویدیو</h2>
              <Markdown>{video.body}</Markdown>
            </section>
          )}
          <nav aria-label="ویدیوی قبلی و بعدی" className="grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link to={routes.video(prev.id)} className="flex min-h-14 items-center gap-2 rounded-md border border-line bg-surface p-3 no-underline">
                <ArrowRight aria-hidden className="size-5 shrink-0" />
                <span><span className="block text-xs text-muted">ویدیوی قبلی</span>{prev.title}</span>
              </Link>
            ) : <span />}
            {next && (
              <Link to={routes.video(next.id)} className="flex min-h-14 items-center justify-end gap-2 rounded-md border border-line bg-surface p-3 text-end no-underline">
                <span><span className="block text-xs text-muted">ویدیوی بعدی</span>{next.title}</span>
                <ArrowLeft aria-hidden className="size-5 shrink-0" />
              </Link>
            )}
          </nav>
        </div>
        <aside className="min-w-0 space-y-8">
          {video.objectives.length > 0 && (
            <section aria-labelledby="goals" className="rounded-md border border-line bg-surface p-5">
              <h2 id="goals" className="mb-2 font-extrabold">هدف‌های آموزشی</h2>
              <ul className="space-y-1.5">
                {video.objectives.map((o) => (
                  <li key={o} className="flex items-start gap-2"><Check aria-hidden className="mt-1.5 size-4 shrink-0 text-primary" />{o}</li>
                ))}
              </ul>
            </section>
          )}
          {lessons.length > 0 && (
            <Section title="درس‌نامه‌های مرتبط" id="rel-lessons">
              <ul className="divide-y divide-line border-y border-line">
                {lessons.map((l) => (
                  <li key={l.id} className="py-2.5"><Link to={routes.module(l.grade, l.course, l.module, l.id)}>{l.title}</Link></li>
                ))}
              </ul>
            </Section>
          )}
          <RelatedContent related={{ videos: [], exercises: pick(video.exercises, getExercise), questionSets: [], quizzes: [], resources: pick(video.resources, getResource) }} />
        </aside>
      </div>
    </>
  )
}
