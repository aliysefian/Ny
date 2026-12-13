export type QuizMode = 'practice' | 'exam'

export const quizModeLabels: Record<QuizMode, string> = {
  practice: 'حالت تمرینی',
  exam: 'حالت آزمونی',
}

export const quizModeDescriptions: Record<QuizMode, string> = {
  practice: 'بعد از هر سؤال، همان‌جا می‌فهمی درست جواب دادی یا نه و توضیح را می‌خوانی. زمان ندارد.',
  exam: 'مثل امتحان: اول به همهٔ سؤال‌ها جواب می‌دهی، بعد نتیجه و توضیح‌ها را می‌بینی. اگر آزمون زمان داشته باشد، شمارش معکوس دارد.',
}

export const parseQuizMode = (raw: string | null | undefined): QuizMode => (raw === 'exam' ? 'exam' : 'practice')
