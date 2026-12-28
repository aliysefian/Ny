import { modules } from '../modules'
import type { Lesson } from '../types'
import { advancedLessons } from './advanced'
import { coreLessons } from './core'
import { fileAndUserLessons } from './files-users'

const all = [...coreLessons, ...fileAndUserLessons, ...advancedLessons]
/** All lessons in curriculum order: by module, then in authoring order. */
export const lessons: Lesson[] = modules.flatMap((m) => all.filter((l) => l.moduleId === m.id))
export const getLesson = (id: string | null | undefined) => lessons.find((l) => l.id === id)
export const lessonsOf = (moduleId: string) => lessons.filter((l) => l.moduleId === moduleId)
