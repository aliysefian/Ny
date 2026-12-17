import { useEffect } from 'react'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { AppRoutes } from '@/app/App'
import { reloadFromStorage } from '@/features/learning-progress/store'

beforeEach(() => {
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
  reloadFromStorage()
})

const nav: { go: (to: string) => void } = { go: () => {} }
/** Exposes the current URL and a way to navigate, since MemoryRouter has no address bar. */
function LocationProbe() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    nav.go = navigate
  }, [navigate])
  return <span hidden data-testid="url">{pathname + search}</span>
}

async function open(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
      <LocationProbe />
    </MemoryRouter>,
  )
  await act(async () => {})
  return { user: userEvent.setup(), ...view }
}

describe('course navigation', () => {
  it('opens a course, shows its modules and lessons, and navigates to a lesson', async () => {
    const { user } = await open('/courses/10/basic-technical-knowledge')
    expect(await screen.findByRole('heading', { level: 1, name: 'دانش فنی پایه' })).toBeInTheDocument()
    expect(screen.getAllByText(/پودمان 3: حل مسئله/).length).toBeGreaterThan(0)
    const main = screen.getByRole('main')
    await user.click(within(main).getAllByRole('link', { name: 'سیستم اعداد دودویی' })[0]!)
    expect(await screen.findByRole('heading', { level: 1, name: 'سیستم اعداد دودویی' })).toBeInTheDocument()
    expect(screen.getByText('در این درس یاد می‌گیری')).toBeInTheDocument()
  })
  it('shows a not-found state for unknown courses and lessons', async () => {
    await open('/courses/10/does-not-exist')
    expect(await screen.findByRole('heading', { level: 1, name: 'درس پیدا نشد' })).toBeInTheDocument()
  })
  it('marks a lesson as read and remembers it', async () => {
    const { user } = await open('/courses/10/basic-technical-knowledge/3/binary-numbers')
    const button = await screen.findByRole('button', { name: /این درس را خواندم/ })
    await user.click(button)
    expect(screen.getByRole('button', { name: /انجام شد/ })).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(localStorage.getItem('ny-portal:learning')!).completedLessons).toContain('binary-numbers')
  })
})

describe('question bank', () => {
  it('filters question sets by grade and shows an empty state when nothing matches', async () => {
    const { user } = await open('/questions')
    await screen.findByRole('heading', { level: 1, name: 'بانک سؤالات' })
    expect(screen.getByRole('link', { name: 'نمونه سؤال آدرس‌دهی IPv4' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('پایهٔ تحصیلی'), '12')
    expect(screen.queryByRole('link', { name: 'نمونه سؤال HTML و CSS' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'نمونه سؤال آدرس‌دهی IPv4' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('نوع سؤال'), 'descriptive')
    expect(screen.getByText('مجموعه‌ای با این فیلترها پیدا نشد')).toBeInTheDocument()
  })
  it('searches question text and filters to questions with an answer key', async () => {
    const { user } = await open('/questions?q=%D9%85%D8%A7%D8%B3%DA%A9')
    await screen.findByRole('heading', { level: 1, name: 'بانک سؤالات' })
    expect(screen.getByLabelText('جست‌وجو در متن سؤال‌ها')).toHaveValue('ماسک')
    expect(screen.getByRole('button', { name: 'حذف فیلتر جست‌وجو: ماسک' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'نمونه سؤال HTML و CSS' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'نمونه سؤال آدرس‌دهی IPv4' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'حذف فیلتر جست‌وجو: ماسک' }))
    expect(screen.getByRole('link', { name: 'نمونه سؤال HTML و CSS' })).toBeInTheDocument()
    await user.click(screen.getByLabelText('فقط سؤال‌های دارای پاسخ‌نامه'))
    expect(screen.getByTestId('url')).toHaveTextContent('answered=1')
    expect(screen.getByRole('status')).toHaveTextContent(/سؤال/)
  })
  it('reveals and hides an answer with correct ARIA state', async () => {
    const { user } = await open('/questions/binary-number-system-questions/q1')
    const reveal = await screen.findByRole('button', { name: 'نمایش پاسخ' })
    expect(reveal).toHaveAttribute('aria-expanded', 'false')
    await user.click(reveal)
    const hide = screen.getByRole('button', { name: 'پنهان کردن پاسخ' })
    expect(hide).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/ج\) 10/)).toBeInTheDocument()
  })
})

describe('videos', () => {
  it('renders video metadata and loads the official embed only after clicking play', async () => {
    const { user } = await open('/videos/fixture-video')
    expect(await screen.findByRole('heading', { level: 1, name: 'ویدیوی آزمایشی مبنای دودویی' })).toBeInTheDocument()
    expect(screen.getByText(/مدت: ۱۲:۳۰/)).toBeInTheDocument()
    expect(screen.getByText('هدف آزمایشی اول')).toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()
    const fallback = screen.getByRole('link', { name: /مشاهده در آپارات/ })
    expect(fallback).toHaveAttribute('href', 'https://www.aparat.com/v/abc123XYZ')
    await user.click(screen.getByRole('button', { name: /پخش ویدیو/ }))
    const frame = document.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBe('https://www.aparat.com/video/video/embed/videohash/abc123XYZ/vt/frame')
    expect(frame).toHaveAttribute('title')
    expect(frame.getAttribute('src')).not.toContain('autoplay')
  })
  it('lists videos without loading any player and offers next-video navigation', async () => {
    await open('/videos')
    await screen.findByRole('heading', { level: 1, name: 'ویدیوها' })
    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.getAllByRole('link', { name: /ویدیوی آزمایشی/ }).length).toBeGreaterThan(1)
  })
  it('marks a video as completed manually', async () => {
    const { user } = await open('/videos/fixture-video')
    await user.click(await screen.findByRole('button', { name: /این ویدیو را دیدم/ }))
    expect(JSON.parse(localStorage.getItem('ny-portal:learning')!).completedVideos).toEqual(['fixture-video'])
  })
})

describe('resources and saved content', () => {
  it('shows download links and lets students save a resource', async () => {
    const { user } = await open('/resources')
    await screen.findByRole('heading', { level: 1, name: 'منابع آموزشی' })
    const download = screen.getByRole('link', { name: /دانلود/ })
    expect(download.getAttribute('href')).toMatch(/downloads\/fixture\.pdf$/)
    const external = screen.getAllByRole('link', { name: /باز کردن/ })[0]!
    expect(external).toHaveAttribute('rel', 'noopener noreferrer')
    await user.click(screen.getByRole('button', { name: /ذخیره: جزوهٔ آزمایشی/ }))
    expect(screen.getByRole('button', { name: /حذف از ذخیره‌ها: جزوهٔ آزمایشی/ })).toHaveAttribute('aria-pressed', 'true')
  })
  it('shows a clear empty state when a filter matches nothing', async () => {
    await open('/resources?type=exam')
    expect(await screen.findByText('منبعی با این فیلترها پیدا نشد')).toBeInTheDocument()
  })
  it('shows saved items on the personal learning page', async () => {
    const { user } = await open('/resources')
    await user.click(await screen.findByRole('button', { name: /ذخیره: جزوهٔ آزمایشی/ }))
    act(() => nav.go('/my-learning'))
    expect(await screen.findByRole('heading', { level: 1, name: 'یادگیری من' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'جزوهٔ آزمایشی' })).toBeInTheDocument()
    expect(screen.getByText(/فقط در همین مرورگر/)).toBeInTheDocument()
  })
})

describe('quiz', () => {
  it('runs a quiz in exam mode to completion, scores it and stores the attempt', async () => {
    const { user } = await open('/quizzes/number-systems-quiz?mode=exam')
    await user.click(await screen.findByRole('button', { name: 'شروع آزمون' }))
    // answer the first question correctly (option 0) and leave the rest blank
    await user.click(screen.getByRole('radio', { name: 'مبنای ۲' }))
    await user.click(screen.getByRole('button', { name: 'پایان و دیدن نتیجه' }))
    expect(screen.getByText(/به ۹ سؤال هنوز جواب نداده‌ای/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'بله، نتیجه را نشان بده' }))
    expect(await screen.findByText('از ۱۰ سؤال، به ۱ سؤال پاسخ درست دادی.')).toBeInTheDocument()
    expect(screen.getAllByText(/بدون پاسخ/).length).toBeGreaterThan(0)
    expect(JSON.parse(localStorage.getItem('ny-portal:learning')!).quizAttempts[0]).toMatchObject({ quizId: 'number-systems-quiz', correct: 1, total: 10 })
    await user.click(screen.getByRole('button', { name: /دوباره امتحان کن/ }))
    expect(screen.getByText(/سؤال ۱ از ۱۰/)).toBeInTheDocument()
  })
  it('practice mode gives immediate feedback and locks the answer', async () => {
    const { user } = await open('/quizzes/number-systems-quiz')
    expect(await screen.findByRole('radio', { name: /حالت تمرینی/ })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'شروع آزمون' }))
    await user.click(screen.getByRole('radio', { name: 'مبنای ۲' }))
    expect(screen.getByText('آفرین، درست جواب دادی.')).toBeInTheDocument()
    expect(screen.getByText(/توضیح:/)).toBeInTheDocument()
    // other options are now disabled: the answer is locked
    const others = screen.getAllByRole('radio').filter((r) => !(r as HTMLInputElement).checked)
    expect(others.every((r) => (r as HTMLInputElement).disabled)).toBe(true)
    await user.click(screen.getByRole('button', { name: 'بعدی' }))
    expect(screen.getByText(/سؤال ۲ از ۱۰/)).toBeInTheDocument()
  })
  it('explains that quizzes are practice only', async () => {
    await open('/quizzes/html-css-quiz')
    expect(await screen.findByText(/تمرین و خودسنجی/)).toBeInTheDocument()
    expect(screen.getByText(/کسی که بخواهد می‌تواند آن‌ها را ببیند/)).toBeInTheDocument()
  })
})

describe('exercise checklist', () => {
  it('persists completed steps', async () => {
    const { user } = await open('/exercises/python-hello')
    const boxes = await screen.findAllByRole('checkbox')
    await user.click(boxes[0]!)
    await user.click(boxes[1]!)
    expect(screen.getByText(/۲ از ۶ مرحله/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('ny-portal:learning')!).exerciseSteps['python-hello']).toEqual([0, 1])
  })
})

describe('teacher profile', () => {
  it('hides optional sections that have not been filled in', async () => {
    await open('/about')
    expect(await screen.findByRole('heading', { level: 1, name: 'دربارهٔ ناهید یوسفیان' })).toBeInTheDocument()
    expect(screen.queryByText('سابقهٔ تدریس')).not.toBeInTheDocument()
    expect(screen.queryByText('نگاه آموزشی')).not.toBeInTheDocument()
    expect(screen.getByText('دربارهٔ این وب‌سایت')).toBeInTheDocument()
  })
})
