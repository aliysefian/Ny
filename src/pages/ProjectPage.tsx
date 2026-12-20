import { useParams } from 'react-router'
import { Markdown } from '@/components/shared/Markdown'
import { MetaLine, DifficultyMark } from '@/components/shared/Meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { getCourse, getProject } from '@/content'
import { gradeLabel } from '@/lib/labels'
import { formatMinutes, toPersianDigits } from '@/lib/persian'
import { routes } from '@/lib/routes'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'
import { JsonLd } from '@/components/shared/JsonLd'
import { learningResourceLd } from '@/lib/jsonld'

function List({ title, items, ordered }: { title: string; items: string[]; ordered?: boolean }) {
  if (!items.length) return null
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <section className="border-t border-line pt-5">
      <h2 className="mb-2 text-lg font-extrabold">{title}</h2>
      <Tag className={`space-y-1.5 ps-6 marker:text-primary ${ordered ? 'list-decimal' : 'list-disc'}`}>
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </Tag>
    </section>
  )
}

export default function ProjectPage() {
  const { project: id } = useParams()
  const p = id ? getProject(id) : undefined
  useVisit('project', p?.id)
  usePageMeta(p?.title, p?.summary)
  if (!p) return <NotFoundPage what="پروژه" />
  return (
    <>
      <JsonLd data={learningResourceLd({ path: routes.project(p.id), name: p.title, description: p.summary, kind: 'پروژهٔ عملی', grade: p.grade })} />
      <PageHeader title={p.title} description={p.summary} crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'پروژه‌ها', to: routes.projects() }, { label: p.title }]}>
        <div className="mt-3">
          <MetaLine items={[p.grade && gradeLabel(p.grade), p.course && getCourse(p.course)?.title, <DifficultyMark key="d" level={p.difficulty} />, `زمان تقریبی: ${formatMinutes(Math.round(p.estimatedHours * 60))}`]} />
        </div>
      </PageHeader>
      <div className="container-page py-10">
        <div className="max-w-3xl space-y-6">
          <List title="هدف‌های یادگیری" items={p.objectives} />
          <List title="دانستنی‌های لازم" items={p.knowledge} />
          <List title="نیازمندی‌های پروژه" items={p.requirements} />
          <List title="مراحل انجام" items={p.steps} ordered />
          <List title="چیزهایی که باید تحویل بدهی" items={p.deliverables} />
          <List title="معیار ارزیابی" items={p.criteria} />
          <List title="کار اضافه (اختیاری)" items={p.extensions} />
          {p.body && (
            <section className="border-t border-line pt-5">
              <h2 className="mb-2 text-lg font-extrabold">نکته</h2>
              <Markdown>{p.body}</Markdown>
            </section>
          )}
          <p className="text-sm text-muted">تعداد مرحله‌ها: {toPersianDigits(p.steps.length)}. اگر جایی گیر کردی، از معلمت کمک بگیر.</p>
        </div>
      </div>
    </>
  )
}
