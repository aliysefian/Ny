import { describe, expect, it } from 'vitest'
import { applyQuestionFilters, hasAnswerKey, type QuestionFilterValues } from '@/features/questions/filter'
import type { Question, QuestionSet } from '@/schemas/content'

const q = (over: Partial<Question> & { id: string }): Question => ({ type: 'descriptive', text: 'x', difficulty: 'beginner', lessons: [], ...over }) as Question
const set = (id: string, grade: 10 | 11 | 12, questions: Question[]): QuestionSet => ({ id, title: id, grade, course: 'c', term: 'practice', published: true, questions })
const none: QuestionFilterValues = { grade: '', course: '', module: '', type: '', difficulty: '', term: '', answered: '', q: '' }

const sets = [
  set('a', 10, [q({ id: 'a1', type: 'mcq', text: 'ماسک زیرشبکه چیست؟', options: ['x', 'y'], correct: 0 }), q({ id: 'a2', text: 'سؤال بدون پاسخ' })]),
  set('b', 11, [q({ id: 'b1', text: 'تگ عنوان', answer: 'h1' }), q({ id: 'b2', text: 'كلمه با کاف عربی', explanation: 'e' })]),
]

describe('question bank filters', () => {
  it('detects an answer key', () => {
    expect(hasAnswerKey(sets[0]!.questions[0]!)).toBe(true)
    expect(hasAnswerKey(sets[0]!.questions[1]!)).toBe(false)
    expect(hasAnswerKey(sets[1]!.questions[1]!)).toBe(true)
  })
  it('keeps only questions (and their sets) matching the normalised query', () => {
    const r = applyQuestionFilters(sets, { ...none, q: 'ماسك' }) // Arabic kaf
    expect(r.sets.map((s) => s.id)).toEqual(['a'])
    expect(r.questions.map((x) => x.question.id)).toEqual(['a1'])
    expect(applyQuestionFilters(sets, { ...none, q: 'کلمه' }).questions.map((x) => x.question.id)).toEqual(['b2'])
  })
  it('filters to questions with an answer key and combines with set filters', () => {
    const r = applyQuestionFilters(sets, { ...none, answered: '1' })
    expect(r.questions.map((x) => x.question.id)).toEqual(['a1', 'b1', 'b2'])
    expect(applyQuestionFilters(sets, { ...none, answered: '1', grade: '10' }).questions.map((x) => x.question.id)).toEqual(['a1'])
    expect(applyQuestionFilters(sets, { ...none, type: 'short' }).sets).toEqual([])
  })
})
