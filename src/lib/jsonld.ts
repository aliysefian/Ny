/** schema.org structured data builders. Fields that are unknown (no public URL yet, no date) are simply omitted. */
import { site } from '@/content'
import type { Course, Video } from '@/schemas/content'
import { gradeLabel } from './labels'
import { aparatEmbedUrl, parseAparat } from './aparat'
import { isoDuration, pageUrl } from './seo'

type Ld = Record<string, unknown>

const urlOf = (path: string) => (site.url ? pageUrl(site.url, path) : undefined)
const fileUrl = (assetPath: string | undefined) => (site.url && assetPath ? `${site.url}${assetPath}` : undefined)
const author = { '@type': 'Person', name: site.teacherName }

export const websiteLd = (): Ld => ({
  '@type': 'WebSite',
  name: site.title,
  description: site.description,
  inLanguage: 'fa-IR',
  url: urlOf('/'),
  author,
})

export function breadcrumbLd(crumbs: { label: string; to?: string }[], currentPath: string): Ld | undefined {
  if (!site.url) return undefined
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: urlOf(c.to ?? currentPath) })),
  }
}

export const courseLd = (course: Course, path: string): Ld => ({
  '@type': 'Course',
  name: course.title,
  description: course.summary,
  inLanguage: 'fa-IR',
  url: urlOf(path),
  educationalLevel: gradeLabel(course.grade),
  provider: author,
})

export interface LearningResourceInput {
  path: string
  name: string
  description: string
  /** e.g. "درس‌نامه", "تمرین", "آزمون". */
  kind: string
  grade?: number
  objectives?: string[]
  minutes?: number
  updated?: string
  /** Course the resource belongs to. */
  course?: { title: string; path: string }
}

export const learningResourceLd = (r: LearningResourceInput): Ld => ({
  '@type': 'LearningResource',
  name: r.name,
  description: r.description,
  inLanguage: 'fa-IR',
  url: urlOf(r.path),
  learningResourceType: r.kind,
  educationalLevel: r.grade ? gradeLabel(r.grade) : undefined,
  teaches: r.objectives?.length ? r.objectives : undefined,
  timeRequired: r.minutes ? `PT${r.minutes}M` : undefined,
  dateModified: r.updated,
  isPartOf: r.course ? { '@type': 'Course', name: r.course.title, url: urlOf(r.course.path) } : undefined,
  author,
})

/** Google only accepts a VideoObject with a thumbnail and an upload date, so without them we emit nothing. */
export function videoLd(video: Video, path: string, description: string): Ld | undefined {
  const thumbnail = fileUrl(video.thumbnail)
  const hash = parseAparat(video.aparat)
  if (!thumbnail || !video.updated || !hash) return undefined
  return {
    '@type': 'VideoObject',
    name: video.title,
    description,
    thumbnailUrl: [thumbnail],
    uploadDate: video.updated,
    duration: video.duration ? isoDuration(video.duration) : undefined,
    embedUrl: aparatEmbedUrl(hash),
    inLanguage: 'fa-IR',
    url: urlOf(path),
    author,
  }
}
