import type { Difficulty, ExamTerm, ExerciseCategory, QuestionType, ResourceType } from '@/schemas/content'

export const difficultyLabels: Record<Difficulty, string> = {
  beginner: 'مقدماتی',
  intermediate: 'متوسط',
  advanced: 'پیشرفته',
}
/** Dots give a non-color cue for difficulty. */
export const difficultyLevel: Record<Difficulty, number> = { beginner: 1, intermediate: 2, advanced: 3 }

export const questionTypeLabels: Record<QuestionType, string> = {
  mcq: 'چهارگزینه‌ای',
  truefalse: 'درست یا نادرست',
  short: 'کوتاه‌پاسخ',
  descriptive: 'تشریحی',
  practical: 'عملی',
}

export const termLabels: Record<ExamTerm, string> = {
  first: 'نوبت اول',
  second: 'نوبت دوم',
  module: 'امتحان پودمان',
  retake: 'جبرانی / شهریور',
  practice: 'تمرینی',
}

export const exerciseCategoryLabels: Record<ExerciseCategory, string> = {
  windows: 'ویندوز',
  linux: 'لینوکس',
  networking: 'شبکه',
  programming: 'برنامه‌نویسی',
  python: 'پایتون',
  'html-css': 'HTML و CSS',
  databases: 'پایگاه داده',
  hardware: 'سخت‌افزار',
  office: 'مایکروسافت آفیس',
  security: 'مبانی امنیت شبکه',
}

export const resourceTypeLabels: Record<ResourceType, string> = {
  pdf: 'جزوه (PDF)',
  worksheet: 'برگهٔ تمرین',
  slides: 'اسلاید',
  code: 'کد نمونه',
  link: 'پیوند آموزشی',
  textbook: 'کتاب درسی',
  exam: 'آمادگی امتحان',
}

export const gradeLabel = (grade: number) => `پایهٔ ${['دهم', 'یازدهم', 'دوازدهم'][grade - 10] ?? grade}`
export const gradeName = (grade: number) => ['دهم', 'یازدهم', 'دوازدهم'][grade - 10] ?? String(grade)
