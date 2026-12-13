import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Markdown } from '@/components/shared/Markdown'
import { parseCalloutMarker } from '@/components/educational/EducationalCallout'
import { createSlugger, extractHeadings, slugify } from '@/features/courses/toc'

describe('table of contents', () => {
  it('slugifies Persian headings and keeps digits', () => {
    expect(slugify('ماسک زیرشبکه')).toBe('ماسک-زیرشبکه')
    expect(slugify('مثال: عدد ۱۳')).toBe('مثال-عدد-۱۳')
    expect(slugify('HTML چیست؟')).toBe('html-چیست')
    expect(slugify('???')).toBe('section')
  })
  it('de-duplicates repeated headings', () => {
    const slug = createSlugger()
    expect(slug('خودت امتحان کن')).toBe('خودت-امتحان-کن')
    expect(slug('خودت امتحان کن')).toBe('خودت-امتحان-کن-2')
    expect(slug('خودت امتحان کن')).toBe('خودت-امتحان-کن-3')
  })
  it('extracts h2/h3 only and ignores headings inside code fences', () => {
    const md = ['# عنوان صفحه', '## یک', 'متن', '```bash', '## not a heading', '```', '### دو `code`', '#### چهار', '## یک', '~~~', '## nope', '~~~'].join('\n')
    expect(extractHeadings(md)).toEqual([
      { id: 'یک', text: 'یک', level: 2 },
      { id: 'دو-code', text: 'دو code', level: 3 },
      { id: 'یک-2', text: 'یک', level: 2 },
    ])
  })
  it('renders matching ids on the real headings', () => {
    const { container } = render(<Markdown>{'## ماسک زیرشبکه\n\nمتن\n\n## ماسک زیرشبکه'}</Markdown>)
    const ids = [...container.querySelectorAll('h2')].map((h) => h.id)
    expect(ids).toEqual(extractHeadings('## ماسک زیرشبکه\n\n## ماسک زیرشبکه').map((h) => h.id))
  })
})

describe('callouts', () => {
  it('parses markers in Persian and English with an optional custom title', () => {
    expect(parseCalloutMarker('[!نکته]\nمتن')).toEqual({ type: 'note', title: undefined, rest: 'متن' })
    expect(parseCalloutMarker('[!WARNING] عنوان من\nمتن')).toEqual({ type: 'warning', title: 'عنوان من', rest: 'متن' })
    expect(parseCalloutMarker('[!اشتباه رایج]')).toEqual({ type: 'mistake', title: undefined, rest: '' })
    expect(parseCalloutMarker('[!چیز عجیب]\nمتن')).toBeNull()
    expect(parseCalloutMarker('متن معمولی')).toBeNull()
  })
  it('renders a marked blockquote as a titled callout with the marker removed', () => {
    render(<Markdown>{'> [!هشدار]\n> مراقب باش.\n>\n> پاراگراف دوم.'}</Markdown>)
    const callout = screen.getByRole('complementary', { name: 'هشدار' })
    expect(callout).toHaveAttribute('data-callout', 'warning')
    expect(callout).toHaveTextContent('مراقب باش.')
    expect(callout).toHaveTextContent('پاراگراف دوم.')
    expect(callout.textContent).not.toContain('[!')
    expect(document.querySelector('blockquote')).toBeNull()
  })
  it('uses the custom title when given', () => {
    render(<Markdown>{'> [!نکته] قانون خوب\n> از حساب استاندارد استفاده کن.'}</Markdown>)
    expect(screen.getByRole('complementary', { name: 'قانون خوب' })).toHaveTextContent('از حساب استاندارد استفاده کن.')
  })
  it('leaves plain and unknown-marker blockquotes untouched', () => {
    const { container } = render(<Markdown>{'> نقل‌قول ساده\n\n> [!X]\n> ناشناخته'}</Markdown>)
    expect(container.querySelectorAll('blockquote')).toHaveLength(2)
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(container).toHaveTextContent('[!X]')
  })
})

describe('code blocks', () => {
  it('renders fenced code through CodeBlock with a copy button and language label', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    render(<Markdown>{'```python\nprint("hi")\n```'}</Markdown>)
    const pre = screen.getByLabelText('کد python')
    expect(pre).toHaveAttribute('dir', 'ltr')
    expect(pre).toHaveTextContent('print("hi")')
    const button = screen.getByRole('button', { name: 'کپی کد python' })
    button.click()
    expect(writeText).toHaveBeenCalledWith('print("hi")')
    expect(await screen.findByText('کد کپی شد.')).toBeInTheDocument()
  })
  it('hides the copy button when the clipboard API is unavailable', () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    render(<Markdown>{'```text\n1011\n```'}</Markdown>)
    expect(screen.queryByRole('button', { name: /کپی/ })).toBeNull()
    expect(screen.getByLabelText('کد text')).toHaveTextContent('1011')
  })
})
