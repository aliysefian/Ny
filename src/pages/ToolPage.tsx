import { Suspense } from 'react'
import { useParams } from 'react-router'
import { PageHeader } from '@/components/shared/PageHeader'
import { getToolMeta } from '@/features/educational-tools/meta'
import { toolComponents } from '@/features/educational-tools/registry'
import { ToolLayout } from '@/features/educational-tools/ToolLayout'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useVisit } from '@/hooks/useVisit'
import { usePageMeta } from '@/hooks/usePageMeta'
import NotFoundPage from './NotFoundPage'

export default function ToolPage() {
  const { tool: id } = useParams()
  const meta = id ? getToolMeta(id) : undefined
  const Tool = id ? toolComponents[id] : undefined
  useVisit('tool', meta?.id)
  usePageMeta(meta?.title, meta?.description)
  if (!meta || !Tool) return <NotFoundPage what="ابزار" />
  const app = meta.layout === 'app'
  return (
    <>
      <PageHeader compact={app} title={meta.title} description={app ? undefined : meta.description} crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'ابزارها', to: routes.tools() }, { label: meta.title }]} />
      <div className={cn('container-page', app ? 'max-w-[110rem] py-4' : 'py-10')}>
        <ToolLayout meta={meta}>
          <Suspense fallback={<p role="status" className="py-10 text-center text-muted">در حال بارگذاری ابزار…</p>}>
            <Tool />
          </Suspense>
        </ToolLayout>
      </div>
    </>
  )
}
