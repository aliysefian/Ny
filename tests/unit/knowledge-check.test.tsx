import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { parseKnowledgeCheck, splitLessonBody } from '@/features/courses/knowledge-check'
import { LessonBody } from '@/features/courses/LessonBody'

const check = `> [!خودآزمایی] عدد \`101\` چند است؟
> - [ ] ۳
> - [x] ۵
> - [ ] ۶
>
> توضیح: ۴ + ۱ = ۵`

describe('knowledge checks in lesson markdown', () => {
  it('parses question, options, correct answer and explanation', () => {
    const c = parseKnowledgeCheck(check.split('\n'))
    expect(c).not.toBeNull()
    expect(c!.question).toContain('چند است')
    expect(c!.options.map((o) => o.correct)).toEqual([false, true, false])
    expect(c!.explanation).toBe('۴ + ۱ = ۵')
  })

  it('rejects blocks without a correct option or with fewer than two options', () => {
    expect(parseKnowledgeCheck(['> [!خودآزمایی] س؟', '> - [ ] الف', '> - [ ] ب'])).toBeNull()
    expect(parseKnowledgeCheck(['> [!خودآزمایی] س؟', '> - [x] الف'])).toBeNull()
  })

  it('splits markdown around checks and leaves fenced code alone', () => {
    const md = `## الف\n\nمتن\n\n${check}\n\n## ب\n\n\`\`\`text\n> [!خودآزمایی] این کد است\n\`\`\`\n`
    const segs = splitLessonBody(md)
    expect(segs.map((s) => s.kind)).toEqual(['markdown', 'check', 'markdown'])
    expect((segs[2] as { text: string }).text).toContain('[!خودآزمایی] این کد است')
  })

  it('renders an interactive question with immediate feedback and retry', async () => {
    const user = userEvent.setup()
    render(<LessonBody>{`## عنوان\n\n${check}\n\n## عنوان\n`}</LessonBody>)
    // shared slugger: the second identical heading gets a distinct id
    const ids = screen.getAllByRole('heading', { level: 2 }).map((h) => h.id)
    expect(new Set(ids).size).toBe(2)
    await user.click(screen.getByRole('button', { name: /۳/ }))
    expect(screen.getByRole('status')).toHaveTextContent('درست نبود')
    expect(screen.getByRole('status')).toHaveTextContent('۴ + ۱ = ۵')
    await user.click(screen.getByRole('button', { name: 'دوباره' }))
    await user.click(screen.getByRole('button', { name: /۵/ }))
    expect(screen.getByRole('status')).toHaveTextContent('درست است')
  })
})
