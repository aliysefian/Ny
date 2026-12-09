import type { Quiz, QuizQuestion } from '@/schemas/content'
import { toPersianDigits } from '@/lib/persian'

export type AnswerValue = number | boolean
export type Answers = Record<string, AnswerValue | undefined>

export interface ScoredItem {
  question: QuizQuestion
  answer: AnswerValue | undefined
  isCorrect: boolean
}

export interface QuizScore {
  correct: number
  total: number
  unanswered: number
  percent: number
  items: ScoredItem[]
}

export function scoreQuiz(quiz: Pick<Quiz, 'questions'>, answers: Answers): QuizScore {
  const items = quiz.questions.map((question) => {
    const answer = answers[question.id]
    return { question, answer, isCorrect: answer !== undefined && answer === question.correct }
  })
  const correct = items.filter((i) => i.isCorrect).length
  const total = items.length
  return {
    correct,
    total,
    unanswered: items.filter((i) => i.answer === undefined).length,
    percent: total ? Math.round((correct / total) * 100) : 0,
    items,
  }
}

export function resultMessage({ correct, total }: Pick<QuizScore, 'correct' | 'total'>): string {
  return `از ${toPersianDigits(total)} سؤال، به ${toPersianDigits(correct)} سؤال پاسخ درست دادی.`
}

export function encouragement(percent: number): string {
  if (percent === 100) return 'عالی بود! همهٔ جواب‌ها درست بود.'
  if (percent >= 80) return 'خیلی خوب! فقط چند مورد را مرور کن.'
  if (percent >= 50) return 'خوب پیش رفتی. سؤال‌های اشتباه را بخوان و دوباره امتحان کن.'
  return 'اشکالی ندارد. درس را دوباره بخوان و بعد دوباره امتحان کن؛ هر بار بهتر می‌شوی.'
}
