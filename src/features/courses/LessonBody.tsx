import { Markdown } from '@/components/shared/Markdown'
import { createSlugger } from './toc'
import { KnowledgeCheck } from './KnowledgeCheck'
import { splitLessonBody } from './knowledge-check'

/** Lesson markdown with inline knowledge checks lifted out as interactive questions. */
export function LessonBody({ children }: { children: string }) {
  const segments = splitLessonBody(children)
  // One slugger for the whole lesson keeps heading ids identical to extractHeadings().
  const slug = createSlugger()
  let n = 0
  return (
    <div className="md max-w-none">
      {segments.map((seg, i) =>
        seg.kind === 'markdown' ? (
          <Markdown key={i} className="max-w-none" slugger={slug}>{seg.text}</Markdown>
        ) : (
          <KnowledgeCheck key={i} check={seg.check} number={++n} />
        ),
      )}
    </div>
  )
}
