import { Link } from 'react-router'
import { ClipboardCheck, FileQuestion, Library, ListChecks, PlayCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { content } from '@/content'
import { MetaLine, DifficultyMark, Duration } from '@/components/shared/Meta'
import { exerciseCategoryLabels, termLabels } from '@/lib/labels'
import { toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import type { Exercise, Lesson, Quiz, QuestionSet, Resource, Video } from '@/schemas/content'

export interface Related {
  videos: Video[]
  exercises: Exercise[]
  questionSets: QuestionSet[]
  quizzes: Quiz[]
  resources: Resource[]
}

export const relatedForCourse = (course: string, module?: number): Related => {
  const inModule = <T extends { course?: string; module?: number }>(x: T) =>
    x.course === course && (module === undefined || x.module === undefined || x.module === module)
  return {
    videos: content.videos.filter(inModule),
    exercises: content.exercises.filter(inModule),
    questionSets: content.questionSets.filter(inModule),
    quizzes: content.quizzes.filter(inModule),
    resources: content.resources.filter(inModule),
  }
}

export const relatedForLesson = (lesson: Lesson): Related => {
  const byIds = <T extends { id: string }>(list: T[], ids: string[], extra: (x: T) => boolean) => list.filter((x) => ids.includes(x.id) || extra(x))
  return {
    videos: byIds(content.videos, lesson.videos, (v) => v.lessons.includes(lesson.id)),
    exercises: byIds(content.exercises, lesson.exercises, (e) => e.lessons.includes(lesson.id)),
    questionSets: byIds(content.questionSets, lesson.questionSets, (s) => s.questions.some((q) => q.lessons.includes(lesson.id))),
    quizzes: byIds(content.quizzes, lesson.quizzes, (q) => q.lessons.includes(lesson.id)),
    resources: content.resources.filter((r) => lesson.resources.includes(r.id)),
  }
}

export const hasRelated = (r: Related) => Object.values(r).some((l) => l.length > 0)

function Group({ icon: Icon, title, children }: { icon: typeof PlayCircle; title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-2 font-extrabold">
        <Icon aria-hidden className="size-5 text-primary" />
        {title}
      </h3>
      <ul className="divide-y divide-line border-y border-line">{children}</ul>
    </div>
  )
}

const Row = ({ to, title, meta }: { to: string; title: string; meta?: ReactNode }) => (
  <li className="py-2.5">
    <Link to={to} className="font-medium">{title}</Link>
    {meta && <div className="mt-0.5">{meta}</div>}
  </li>
)

export function RelatedContent({ related }: { related: Related }) {
  if (!hasRelated(related)) return null
  return (
    <div className="grid gap-8 md:grid-cols-2">
      {related.videos.length > 0 && (
        <Group icon={PlayCircle} title="ویدیوهای مرتبط">
          {related.videos.map((v) => <Row key={v.id} to={routes.video(v.id)} title={v.title} meta={v.duration && <MetaLine items={[`مدت: ${toPersianDigits(v.duration)}`]} />} />)}
        </Group>
      )}
      {related.exercises.length > 0 && (
        <Group icon={ListChecks} title="تمرین‌های عملی">
          {related.exercises.map((e) => <Row key={e.id} to={routes.exercise(e.id)} title={e.title} meta={<MetaLine items={[exerciseCategoryLabels[e.category], <DifficultyMark key="d" level={e.difficulty} />, <Duration key="t" minutes={e.estimatedMinutes} />]} />} />)}
        </Group>
      )}
      {related.questionSets.length > 0 && (
        <Group icon={FileQuestion} title="نمونه سؤال">
          {related.questionSets.map((s) => <Row key={s.id} to={routes.questionSet(s.id)} title={s.title} meta={<MetaLine items={[termLabels[s.term], `${toPersianDigits(s.questions.length)} سؤال`]} />} />)}
        </Group>
      )}
      {related.quizzes.length > 0 && (
        <Group icon={ClipboardCheck} title="خودسنجی">
          {related.quizzes.map((q) => <Row key={q.id} to={routes.quiz(q.id)} title={q.title} meta={<MetaLine items={[`${toPersianDigits(q.questions.length)} سؤال`]} />} />)}
        </Group>
      )}
      {related.resources.length > 0 && (
        <Group icon={Library} title="منابع آموزشی">
          {related.resources.map((r) => <Row key={r.id} to={routes.resources()} title={r.title} />)}
        </Group>
      )}
    </div>
  )
}
