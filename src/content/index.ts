import bundle from 'virtual:content'
import type { Course, Lesson, Question, QuestionSet } from '@/schemas/content'

export const content = bundle
export const { site, teacher } = bundle

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]))

const maps = {
  course: byId(bundle.courses),
  lesson: byId(bundle.lessons),
  video: byId(bundle.videos),
  questionSet: byId(bundle.questionSets),
  exercise: byId(bundle.exercises),
  quiz: byId(bundle.quizzes),
  resource: byId(bundle.resources),
  project: byId(bundle.projects),
}

export const getCourse = (id: string) => maps.course.get(id)
export const getLesson = (id: string) => maps.lesson.get(id)
export const getVideo = (id: string) => maps.video.get(id)
export const getQuestionSet = (id: string) => maps.questionSet.get(id)
export const getExercise = (id: string) => maps.exercise.get(id)
export const getQuiz = (id: string) => maps.quiz.get(id)
export const getResource = (id: string) => maps.resource.get(id)
export const getProject = (id: string) => maps.project.get(id)
export const getGrade = (grade: number) => bundle.grades.find((g) => g.grade === grade)

/** Resolve a list of ids, silently skipping anything unpublished. */
export const pick = <T>(ids: readonly string[], getter: (id: string) => T | undefined): T[] =>
  ids.map(getter).filter((x): x is T => x !== undefined)

export const coursesOfGrade = (grade: number) => bundle.courses.filter((c) => c.grade === grade)
export const lessonsOfCourse = (courseId: string) => bundle.lessons.filter((l) => l.course === courseId)
export const lessonsOfModule = (courseId: string, module: number) =>
  lessonsOfCourse(courseId).filter((l) => l.module === module)

/** Lessons in reading order across the whole course. */
export const orderedLessons = (courseId: string): Lesson[] =>
  [...lessonsOfCourse(courseId)].sort((a, b) => a.module - b.module || a.order - b.order)

export const moduleTitle = (course: Course, module: number) => {
  const m = course.modules.find((x) => x.number === module)
  return m?.title ? `پودمان ${module}: ${m.title}` : `پودمان ${module}`
}

export const flatQuestions = (): { set: QuestionSet; question: Question }[] =>
  bundle.questionSets.flatMap((set) => set.questions.map((question) => ({ set, question })))

export const GRADES = [10, 11, 12] as const

export function relatedByModule<T extends { course?: string; module?: number }>(list: T[], course: string, module: number) {
  return list.filter((x) => x.course === course && (x.module === undefined || x.module === module))
}
