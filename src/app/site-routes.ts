/**
 * Every URL the site serves. scripts/prerender.ts writes one index.html per entry (object storage and static
 * hosts cannot rewrite unknown paths to the app shell, so each route needs a real file) and lists the
 * indexable ones in sitemap.xml.
 */
import { content, GRADES } from '@/content'
import { routes } from '@/lib/routes'
import { toolsMeta } from '@/features/educational-tools/meta'

export interface SiteRoute {
  path: string
  /** false: served and prerendered, but marked noindex and left out of the sitemap. */
  indexable: boolean
  /** YYYY-MM-DD, when the content records it. */
  lastmod?: string
}

export function siteRoutes(): SiteRoute[] {
  const list: SiteRoute[] = []
  const add = (path: string, lastmod?: string, indexable = true) => list.push({ path, indexable, lastmod })

  const newest = (dates: (string | undefined)[]) => dates.filter((d): d is string => Boolean(d)).sort().at(-1)
  const lessonDates = (courseId: string) => content.lessons.filter((l) => l.course === courseId).map((l) => l.updated)

  add(routes.home(), newest([...content.lessons.map((l) => l.updated), ...content.videos.map((v) => v.updated), ...content.announcements.map((a) => a.date)]))
  add(routes.courses())
  for (const g of GRADES) if (content.grades.some((x) => x.grade === g)) add(routes.grade(g))
  for (const c of content.courses) {
    add(routes.course(c.grade, c.id), newest(lessonDates(c.id)))
    for (const m of c.modules) add(routes.module(c.grade, c.id, m.number), newest(content.lessons.filter((l) => l.course === c.id && l.module === m.number).map((l) => l.updated)))
  }
  for (const l of content.lessons) add(routes.module(l.grade, l.course, l.module, l.id), l.updated)

  add(routes.videos())
  for (const v of content.videos) add(routes.video(v.id), v.updated)

  add(routes.questions())
  for (const s of content.questionSets) {
    add(routes.questionSet(s.id))
    for (const q of s.questions) add(routes.question(s.id, q.id))
  }

  add(routes.exercises())
  for (const e of content.exercises) add(routes.exercise(e.id), e.updated)
  add(routes.quizzes())
  for (const q of content.quizzes) add(routes.quiz(q.id))
  add(routes.resources())
  add(routes.projects())
  for (const p of content.projects) add(routes.project(p.id))
  add(routes.tools())
  for (const t of toolsMeta) add(routes.tool(t.id))
  add(routes.announcements(), newest(content.announcements.map((a) => a.date)))
  add(routes.about())
  add(routes.help())

  // Personal / query-driven pages: they must load on refresh, but must not be indexed.
  add(routes.search(), undefined, false)
  add(routes.myLearning(), undefined, false)
  return list
}
