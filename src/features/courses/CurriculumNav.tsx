import { Link, useNavigate } from 'react-router'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { lessonsOfModule, moduleTitle } from '@/content'
import { useLearning } from '@/features/learning-progress/store'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import type { Course } from '@/schemas/content'

/** Desktop sidebar: the whole course outline, with the current module/lesson marked. */
export function CurriculumSidebar({ course, module, lesson }: { course: Course; module?: number; lesson?: string }) {
  const { progress } = useLearning()
  return (
    <nav aria-label="فهرست پودمان‌ها و درس‌ها" className="hidden lg:block">
      <div className="sticky top-24 rounded-md border border-line bg-surface p-4">
        <p className="mb-3 font-extrabold">
          <Link to={routes.course(course.grade, course.id)} className="text-ink no-underline hover:text-primary-dark">
            {course.title}
          </Link>
        </p>
        <ol className="space-y-3">
          {course.modules.map((m) => {
            const lessons = lessonsOfModule(course.id, m.number)
            const current = module === m.number
            return (
              <li key={m.number}>
                <Link
                  to={routes.module(course.grade, course.id, m.number)}
                  aria-current={current && !lesson ? 'page' : undefined}
                  className={cn('block text-[0.95rem] leading-7 no-underline', current ? 'font-extrabold text-primary-dark' : 'text-ink')}
                >
                  {moduleTitle(course, m.number)}
                </Link>
                {lessons.length > 0 && (
                  <ul className="mt-1 border-s-2 border-line ps-3">
                    {lessons.map((l) => (
                      <li key={l.id} className="flex items-start justify-between gap-2">
                        <Link
                          to={routes.module(course.grade, course.id, m.number, l.id)}
                          aria-current={lesson === l.id ? 'page' : undefined}
                          className={cn('block py-1 text-sm leading-6 no-underline', lesson === l.id ? 'font-bold text-primary-dark underline decoration-accent decoration-2 underline-offset-4' : 'text-muted hover:text-primary-dark')}
                        >
                          {l.title}
                        </Link>
                        {progress.completedLessons.includes(l.id) && <CompletedMark done label="" />}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </nav>
  )
}

/** Mobile: a compact native selector for modules (no nested scrolling lists). */
export function ModuleSelect({ course, module }: { course: Course; module?: number }) {
  const navigate = useNavigate()
  return (
    <div className="mb-6 lg:hidden">
      <label htmlFor="module-select" className="mb-1 block text-sm font-bold">
        پودمان
      </label>
      <select
        id="module-select"
        className="field"
        value={module ?? ''}
        onChange={(e) => navigate(e.target.value ? routes.module(course.grade, course.id, Number(e.target.value)) : routes.course(course.grade, course.id))}
      >
        <option value="">همهٔ پودمان‌ها</option>
        {course.modules.map((m) => (
          <option key={m.number} value={m.number}>
            {moduleTitle(course, m.number)}
          </option>
        ))}
      </select>
    </div>
  )
}
