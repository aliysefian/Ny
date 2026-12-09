import Fuse, { type Expression } from 'fuse.js'
import { content } from '@/content'
import { plainText } from '@/lib/text'
import { toolsMeta } from '@/features/educational-tools/meta'
import { exerciseCategoryLabels, questionTypeLabels, resourceTypeLabels } from '@/lib/labels'
import { normalizePersian } from '@/lib/persian'
import { routes } from '@/lib/routes'
import type { ContentBundle } from '@/schemas/content'

export type SearchKind = 'course' | 'lesson' | 'video' | 'question' | 'exercise' | 'quiz' | 'resource' | 'project' | 'tool'

export const kindLabels: Record<SearchKind, string> = {
  course: 'درس‌ها',
  lesson: 'درس‌نامه‌ها',
  video: 'ویدیوها',
  question: 'سؤال‌ها',
  exercise: 'تمرین‌ها',
  quiz: 'آزمون‌ها',
  resource: 'منابع',
  project: 'پروژه‌ها',
  tool: 'ابزارها',
}

export const kindOrder: SearchKind[] = ['course', 'lesson', 'video', 'exercise', 'question', 'quiz', 'resource', 'project', 'tool']

export interface SearchDoc {
  id: string
  kind: SearchKind
  title: string
  summary: string
  url: string
  /** normalised copies used by Fuse */
  titleN: string
  keywordsN: string
  bodyN: string
}

const clip = (s: string, n = 700) => s.slice(0, n)

function make(kind: SearchKind, id: string, title: string, summary: string, url: string, keywords = '', body = ''): SearchDoc {
  return {
    id: `${kind}:${id}`,
    kind,
    title,
    summary,
    url,
    titleN: normalizePersian(title),
    keywordsN: normalizePersian(keywords),
    bodyN: normalizePersian(clip(body)),
  }
}

export function buildDocs(c: ContentBundle): SearchDoc[] {
  const docs: SearchDoc[] = []
  for (const x of c.courses) docs.push(make('course', x.id, x.title, x.summary, routes.course(x.grade, x.id), `پایه ${x.grade}`, plainText(x.body)))
  for (const x of c.lessons) {
    const course = c.courses.find((k) => k.id === x.course)
    docs.push(make('lesson', x.id, x.title, course?.title ?? '', routes.module(x.grade, x.course, x.module, x.id), x.objectives.join(' '), plainText(x.body)))
  }
  for (const x of c.videos) docs.push(make('video', x.id, x.title, 'ویدیوی آموزشی', routes.video(x.id), x.objectives.join(' '), plainText(x.body)))
  for (const set of c.questionSets)
    for (const q of set.questions)
      docs.push(
        make('question', `${set.id}/${q.id}`, plainText(q.text), `${set.title} · ${questionTypeLabels[q.type]}`, routes.question(set.id, q.id), set.title, `${q.answer ?? ''} ${q.explanation ?? ''}`),
      )
  for (const x of c.exercises)
    docs.push(make('exercise', x.id, x.title, x.objective, routes.exercise(x.id), `${exerciseCategoryLabels[x.category]} ${x.tools.join(' ')}`, `${x.steps.join(' ')} ${plainText(x.body)}`))
  for (const x of c.quizzes) docs.push(make('quiz', x.id, x.title, x.description ?? '', routes.quiz(x.id), '', x.questions.map((q) => q.text).join(' ')))
  for (const x of c.resources) docs.push(make('resource', x.id, x.title, x.description, routes.resources(), resourceTypeLabels[x.type], x.source ?? ''))
  for (const x of c.projects) docs.push(make('project', x.id, x.title, x.summary, routes.project(x.id), x.knowledge.join(' '), x.objectives.join(' ')))
  for (const t of toolsMeta) docs.push(make('tool', t.id, t.title, t.description, routes.tool(t.id), t.keywords))
  return docs
}

export function createSearcher(docs: SearchDoc[]) {
  const fuse = new Fuse(docs, {
    keys: [
      { name: 'titleN', weight: 0.55 },
      { name: 'keywordsN', weight: 0.2 },
      { name: 'bodyN', weight: 0.25 },
    ],
    threshold: 0.32,
    ignoreLocation: true,
    minMatchCharLength: 2,
    includeScore: true,
  })
  return (query: string, limit = 40): SearchDoc[] => {
    const tokens = normalizePersian(query).split(' ').filter(Boolean)
    if (!tokens.length) return []
    const expression: Expression = {
      $and: tokens.map((t) => ({ $or: (['titleN', 'keywordsN', 'bodyN'] as const).map((k): Record<string, string> => ({ [k]: t })) })),
    }
    return fuse.search(expression, { limit }).map((r) => r.item)
  }
}

let cached: ((q: string, limit?: number) => SearchDoc[]) | undefined
export function search(query: string, limit?: number): SearchDoc[] {
  cached ??= createSearcher(buildDocs(content))
  return cached(query, limit)
}

export function groupHits(hits: SearchDoc[]) {
  return kindOrder
    .map((kind) => ({ kind, label: kindLabels[kind], items: hits.filter((h) => h.kind === kind) }))
    .filter((g) => g.items.length)
}
