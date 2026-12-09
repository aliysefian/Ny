import { describe, expect, it } from 'vitest'
import { encouragement, resultMessage, scoreQuiz } from '@/features/quizzes/scoring'
import type { QuizQuestion } from '@/schemas/content'

const questions: QuizQuestion[] = [
  { id: 'a', type: 'mcq', text: 'x', options: ['1', '2'], correct: 1, explanation: 'e' },
  { id: 'b', type: 'truefalse', text: 'y', correct: false, explanation: 'e' },
  { id: 'c', type: 'mcq', text: 'z', options: ['1', '2'], correct: 0, explanation: 'e' },
]

describe('scoreQuiz', () => {
  it('counts correct answers, including false for true/false and index 0', () => {
    const s = scoreQuiz({ questions }, { a: 1, b: false, c: 0 })
    expect(s).toMatchObject({ correct: 3, total: 3, unanswered: 0, percent: 100 })
  })
  it('treats missing answers as wrong but not as `false`/0', () => {
    const s = scoreQuiz({ questions }, { a: 0 })
    expect(s.correct).toBe(0)
    expect(s.unanswered).toBe(2)
    expect(s.items[1]?.isCorrect).toBe(false)
  })
  it('rounds the percentage', () => {
    expect(scoreQuiz({ questions }, { a: 1 }).percent).toBe(33)
  })
  it('writes the result in Persian', () => {
    expect(resultMessage({ correct: 8, total: 10 })).toBe('از ۱۰ سؤال، به ۸ سؤال پاسخ درست دادی.')
    expect(encouragement(100)).toContain('عالی')
    expect(encouragement(10)).toContain('دوباره')
  })
})
