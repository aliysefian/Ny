import { coursesOfGrade, lessonsOfCourse, lessonsOfModule } from '@/content'
import type { Progress } from '@/features/learning-progress/schema'

export interface ProgressSummary {
  done: number
  total: number
  percent: number
}

const summarize = (ids: string[], progress: Progress): ProgressSummary => {
  const done = ids.filter((id) => progress.completedLessons.includes(id)).length
  return { done, total: ids.length, percent: ids.length ? Math.round((done / ids.length) * 100) : 0 }
}

/** Progress is always computed from the real lesson list, never stored. */
export const courseProgress = (courseId: string, progress: Progress) => summarize(lessonsOfCourse(courseId).map((l) => l.id), progress)

export const moduleProgress = (courseId: string, module: number, progress: Progress) =>
  summarize(lessonsOfModule(courseId, module).map((l) => l.id), progress)

export const gradeProgress = (grade: number, progress: Progress) =>
  summarize(coursesOfGrade(grade).flatMap((c) => lessonsOfCourse(c.id).map((l) => l.id)), progress)
