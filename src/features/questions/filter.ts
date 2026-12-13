import { normalizePersian } from '@/lib/persian'
import { plainText } from '@/lib/text'
import type { Question, QuestionSet } from '@/schemas/content'

export interface QuestionFilterValues {
  grade: string
  course: string
  module: string
  type: string
  difficulty: string
  term: string
  answered: string
  q: string
}

export const questionFilterKeys = ['grade', 'course', 'module', 'type', 'difficulty', 'term', 'answered', 'q'] as const

/** A question "has an answer key" when the student can check themselves against something. */
export const hasAnswerKey = (q: Question) =>
  Boolean(q.answer) || Boolean(q.explanation) || ((q.type === 'mcq' || q.type === 'truefalse') && q.correct !== undefined)

export const matchesQuery = (q: Question, normalizedQuery: string) =>
  !normalizedQuery || normalizePersian(plainText(q.text)).includes(normalizedQuery) || (q.options ?? []).some((o) => normalizePersian(o).includes(normalizedQuery))

export function questionMatches(q: Question, v: QuestionFilterValues, normalizedQuery = normalizePersian(v.q)) {
  return (
    (!v.type || q.type === v.type) &&
    (!v.difficulty || q.difficulty === v.difficulty) &&
    (!v.answered || hasAnswerKey(q)) &&
    matchesQuery(q, normalizedQuery)
  )
}

export function setMatches(s: QuestionSet, v: QuestionFilterValues) {
  return (
    (!v.grade || String(s.grade) === v.grade) &&
    (!v.course || s.course === v.course) &&
    (!v.module || String(s.module) === v.module) &&
    (!v.term || s.term === v.term)
  )
}

/** All filtering is local: sets keep only when at least one of their questions matches. */
export function applyQuestionFilters(all: QuestionSet[], v: QuestionFilterValues) {
  const nq = normalizePersian(v.q)
  const sets = all.filter((s) => setMatches(s, v) && s.questions.some((q) => questionMatches(q, v, nq)))
  const questions = sets.flatMap((set) => set.questions.filter((q) => questionMatches(q, v, nq)).map((question) => ({ set, question })))
  return { sets, questions }
}
