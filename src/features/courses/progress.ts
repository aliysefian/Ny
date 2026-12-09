import { lessonsOfCourse } from '@/content'
import type { Progress } from '@/features/learning-progress/schema'

export function courseProgress(courseId: string, progress: Progress) {
  const lessons = lessonsOfCourse(courseId)
  const done = lessons.filter((l) => progress.completedLessons.includes(l.id)).length
  return { done, total: lessons.length, percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0 }
}
