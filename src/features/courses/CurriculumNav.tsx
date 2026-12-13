import { List } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { CompletedMark } from '@/components/educational/CompletedMark'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { lessonsOfModule, moduleTitle } from '@/content'
import { useLearning } from '@/features/learning-progress/store'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import type { Course } from '@/schemas/content'

interface OutlineProps {
  course: Course
  module?: number
  lesson?: string
  onNavigate?: () => void
}

/** The course outline (modules → lessons) shared by the desktop sidebar and the mobile drawer. */
export function CourseOutline({ course, module, lesson, onNavigate }: OutlineProps) {
  const { progress } = useLearning()
  return (
    <>
      <p className="mb-3 font-extrabold">
        <Link to={routes.course(course.grade, course.id)} onClick={onNavigate} className="text-ink no-underline hover:text-primary-dark">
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
                onClick={onNavigate}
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
                        onClick={onNavigate}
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
    </>
  )
}

/** Desktop sidebar: the whole course outline, with the current module/lesson marked. */
export function CurriculumSidebar({ course, module, lesson }: { course: Course; module?: number; lesson?: string }) {
  return (
    <nav aria-label="فهرست پودمان‌ها و درس‌ها" className="hidden lg:block">
      <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-md border border-line bg-surface p-4">
        <CourseOutline course={course} module={module} lesson={lesson} />
      </div>
    </nav>
  )
}

/** Mobile: a button that opens the same outline in a side drawer. */
export function CurriculumDrawer({ course, module, lesson }: { course: Course; module?: number; lesson?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="lg:hidden">
          <List aria-hidden />
          فهرست درس‌ها
        </Button>
      </DialogTrigger>
      <DialogContent className="inset-y-0 start-0 w-[min(20rem,88vw)] overflow-y-auto p-5" closeLabel="بستن فهرست">
        <DialogTitle className="mb-1 text-lg font-extrabold">فهرست درس‌ها</DialogTitle>
        <DialogDescription className="sr-only">پودمان‌ها و درس‌نامه‌های این درس</DialogDescription>
        <nav aria-label="فهرست پودمان‌ها و درس‌ها (موبایل)" className="mt-3">
          <CourseOutline course={course} module={module} lesson={lesson} onNavigate={() => setOpen(false)} />
        </nav>
      </DialogContent>
    </Dialog>
  )
}

/** Mobile: a compact native selector for modules (no nested scrolling lists). */
export function ModuleSelect({ course, module }: { course: Course; module?: number }) {
  const navigate = useNavigate()
  return (
    <div className="min-w-0 flex-1 lg:hidden">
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

/** Mobile toolbar: module select + drawer button side by side. */
export function MobileCurriculumBar({ course, module, lesson }: { course: Course; module?: number; lesson?: string }) {
  return (
    <div className="mb-6 flex items-end gap-3 lg:hidden">
      <ModuleSelect course={course} module={module} />
      <CurriculumDrawer course={course} module={module} lesson={lesson} />
    </div>
  )
}
