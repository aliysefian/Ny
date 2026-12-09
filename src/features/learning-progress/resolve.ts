import { getExercise, getLesson, getProject, getQuestionSet, getQuiz, getVideo } from '@/content'
import { getToolMeta } from '@/features/educational-tools/meta'
import { routes } from '@/lib/routes'
import type { RecentItem } from './schema'

export interface Resolved {
  title: string
  to: string
  kindLabel: string
}

export const recentKindLabels: Record<RecentItem['kind'], string> = {
  lesson: 'درس‌نامه',
  video: 'ویدیو',
  exercise: 'تمرین',
  quiz: 'آزمون',
  questionSet: 'نمونه سؤال',
  project: 'پروژه',
  tool: 'ابزار',
}

/** Turns a stored id into a link; returns null if the content no longer exists. */
export function resolveRecent(item: Pick<RecentItem, 'kind' | 'id'>): Resolved | null {
  const kindLabel = recentKindLabels[item.kind]
  switch (item.kind) {
    case 'lesson': {
      const l = getLesson(item.id)
      return l ? { title: l.title, to: routes.module(l.grade, l.course, l.module, l.id), kindLabel } : null
    }
    case 'video': {
      const v = getVideo(item.id)
      return v ? { title: v.title, to: routes.video(v.id), kindLabel } : null
    }
    case 'exercise': {
      const e = getExercise(item.id)
      return e ? { title: e.title, to: routes.exercise(e.id), kindLabel } : null
    }
    case 'quiz': {
      const q = getQuiz(item.id)
      return q ? { title: q.title, to: routes.quiz(q.id), kindLabel } : null
    }
    case 'questionSet': {
      const s = getQuestionSet(item.id)
      return s ? { title: s.title, to: routes.questionSet(s.id), kindLabel } : null
    }
    case 'project': {
      const p = getProject(item.id)
      return p ? { title: p.title, to: routes.project(p.id), kindLabel } : null
    }
    case 'tool': {
      const t = getToolMeta(item.id)
      return t ? { title: t.title, to: routes.tool(t.id), kindLabel } : null
    }
  }
}
