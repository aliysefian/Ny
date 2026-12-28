import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { hasHorizontalScroll, watchConsole } from './helpers'

const routes = [
  '/',
  '/courses',
  '/courses/10/basic-technical-knowledge',
  '/courses/12/network-hardware/1/ipv4-subnet-basics',
  '/videos',
  '/videos/fixture-video',
  '/questions',
  '/questions/html-css-questions',
  '/exercises',
  '/exercises/python-hello',
  '/quizzes',
  '/quizzes/number-systems-quiz',
  '/resources',
  '/projects',
  '/projects/computer-lab-network',
  '/tools',
  '/tools/number-converter',
  '/tools/subnet-calculator',
  '/tools/logic-gates',
  '/tools/storage-converter',
  '/tools/html-playground',
  '/tools/linux-lab',
  '/tools/linux-lab?mode=learn&lesson=list-files',
  '/tools/linux-lab?mode=practice',
  '/tools/linux-lab?mode=challenge',
  '/tools/linux-lab?mode=challenge&id=who-am-i',
  '/tools/linux-lab?mode=exam',
  '/tools/linux-lab?mode=reference&cmd=ls',
  '/tools/linux-lab?mode=progress',
  '/announcements',
  '/search?q=ip',
  '/my-learning',
  '/about',
]

const widths = [320, 375, 390, 768, 1024, 1440, 1920]

test.describe('responsive layout', () => {
  for (const width of widths) {
    test(`no horizontal scroll or console errors at ${width}px`, async ({ page }) => {
      test.slow()
      const c = watchConsole(page)
      await page.setViewportSize({ width, height: 900 })
      for (const route of routes) {
        await page.goto(route)
        await page.waitForLoadState('networkidle')
        await expect(page.locator('h1').first()).toBeVisible()
        expect(await hasHorizontalScroll(page), `${route} @${width}`).toBe(false)
      }
      c.expectClean()
    })
  }
})

test.describe('accessibility (axe, WCAG 2.2 AA rules)', () => {
  for (const route of routes) {
    test(`no violations on ${route}`, async ({ page }) => {
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('h1').first()).toBeVisible()
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
    })
  }
  test('quiz in progress and revealed answers have no violations', async ({ page }) => {
    await page.goto('/quizzes/html-css-quiz')
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    await page.getByRole('radio').first().check()
    let results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(results.violations).toEqual([])
    await page.goto('/questions/html-css-questions')
    await page.getByRole('button', { name: 'نمایش پاسخ' }).first().click()
    results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(results.violations).toEqual([])
  })
  test('open search dialog has no violations', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox').fill('ip')
    await expect(page.getByRole('option').first()).toBeVisible()
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(results.violations).toEqual([])
  })
})

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' })

  test('new visitors get light mode; the toggle cycles and the choice persists across reloads', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/')
    const html = page.locator('html')
    // OS prefers dark here, but the site defaults to light until the student chooses.
    await expect(html).not.toHaveClass(/dark/)
    await expect(html).toHaveCSS('color-scheme', 'light')
    const toggle = page.getByRole('button', { name: /حالت نمایش/ })
    await expect(toggle).toHaveAttribute('data-theme-preference', 'light')
    await toggle.click() // light → dark
    await expect(toggle).toHaveAttribute('data-theme-preference', 'dark')
    await expect(html).toHaveClass(/dark/)
    await page.reload()
    await expect(html).toHaveClass(/dark/)
    expect(await page.evaluate(() => localStorage.getItem('ny-portal:theme'))).toBe('dark')
    await toggle.click() // dark → system (OS is dark here)
    await expect(toggle).toHaveAttribute('data-theme-preference', 'system')
    await expect(html).toHaveClass(/dark/)
    expect(await page.evaluate(() => localStorage.getItem('ny-portal:theme'))).toBe('system')
    await toggle.click() // system → light
    await expect(html).not.toHaveClass(/dark/)
    c.expectClean()
  })

  test('no flash: the dark class is present before React renders', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ny-portal:theme', 'dark'))
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  for (const route of routes) {
    test(`no axe violations on ${route} in dark mode`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('ny-portal:theme', 'dark'))
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).toHaveClass(/dark/)
      await expect(page.locator('h1').first()).toBeVisible()
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
    })
  }
  test('quiz in progress, revealed answers and open search have no violations in dark mode', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ny-portal:theme', 'dark'))
    await page.goto('/quizzes/html-css-quiz')
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    await page.getByRole('radio').first().check()
    let results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(results.violations).toEqual([])
    await page.goto('/questions/html-css-questions')
    await page.getByRole('button', { name: 'نمایش پاسخ' }).first().click()
    results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(results.violations).toEqual([])
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox').fill('ip')
    await expect(page.getByRole('option').first()).toBeVisible()
    results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(results.violations).toEqual([])
  })
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true })
  test('menu opens, is keyboard accessible, navigates and closes', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/')
    await expect(page.getByRole('navigation', { name: 'منوی اصلی' })).toBeHidden()
    const burger = page.getByRole('button', { name: 'باز کردن منو' })
    await burger.click()
    const dialog = page.getByRole('dialog', { name: 'منو' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(burger).toBeFocused()
    await burger.click()
    await dialog.getByRole('link', { name: 'تمرین‌ها' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: 'تمرین‌های عملی' })).toBeVisible()
    c.expectClean()
  })
  test('touch targets in the header are at least 44px', async ({ page }) => {
    await page.goto('/')
    for (const name of ['باز کردن منو', 'جست‌وجو در سایت']) {
      const box = await page.getByRole('button', { name }).boundingBox()
      expect(box!.height).toBeGreaterThanOrEqual(44)
      expect(box!.width).toBeGreaterThanOrEqual(44)
    }
  })
  test('course page offers a compact module selector instead of the sidebar', async ({ page }) => {
    await page.goto('/courses/10/basic-technical-knowledge')
    await expect(page.getByRole('navigation', { name: 'فهرست پودمان‌ها و درس‌ها' })).toBeHidden()
    await page.getByLabel('پودمان', { exact: true }).selectOption('3')
    await expect(page.getByRole('heading', { level: 1, name: /پودمان 3/ })).toBeVisible()
  })
})

test.describe('repository sub-path deployment', () => {
  test('assets, fonts, routes, downloads and refresh work under /learn-site/', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/learn-site/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('کامپیوتر را یاد بگیر')
    const fontOk = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].some((f) => f.family.includes('Vazirmatn') && f.status === 'loaded')
    })
    expect(fontOk).toBe(true)
    await page.getByRole('navigation', { name: 'منوی اصلی' }).getByRole('link', { name: 'تمرین‌ها' }).click()
    await page.getByRole('link', { name: 'برنامهٔ سلام و جمع دو عدد' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'برنامهٔ سلام و جمع دو عدد' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'برنامهٔ سلام و جمع دو عدد' })).toBeVisible()
    expect(page.url()).toContain('/learn-site/exercises/python-hello')
    const pdf = await page.request.get('/learn-site/downloads/fixture.pdf')
    expect(pdf.status()).toBe(200)
    expect((await page.request.get('/learn-site/robots.txt')).status()).toBe(200)
    c.expectClean()
  })
})

test.describe('visual stability and security', () => {
  test('cumulative layout shift on the home page is negligible', async ({ page }) => {
    await page.addInitScript(() => {
      ;(window as unknown as { __cls: number }).__cls = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { hadRecentInput: boolean; value: number }[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value
        }
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(500)
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls)
    expect(cls).toBeLessThan(0.1)
  })

  test('HTML playground renders safely: scripts do not run and nothing leaves the sandbox', async ({ page }) => {
    await page.goto('/tools/html-playground')
    const iframe = page.locator('iframe')
    await expect(iframe).toHaveAttribute('sandbox', '')
    await page.getByLabel('HTML', { exact: true }).fill('<h1 id="x">سلام</h1><script>parent.document.title="hacked"</script><img src="https://example.com/x.png">')
    await page.waitForTimeout(500)
    await expect(page).not.toHaveTitle('hacked')
    await expect(page.frameLocator('iframe').locator('#x')).toHaveText('سلام')
  })

  test('markdown content is sanitised (no raw HTML is rendered)', async ({ page }) => {
    await page.goto('/announcements')
    await expect(page.locator('main script:not([type="application/ld+json"])')).toHaveCount(0)
  })
})

test.describe('screenshots', () => {
  const shot = (name: string, route: string, viewport: { width: number; height: number }, full = true, scheme: 'light' | 'dark' = 'light') =>
    test(`capture ${name}`, async ({ page }) => {
      if (scheme === 'dark') await page.addInitScript(() => localStorage.setItem('ny-portal:theme', 'dark'))
      await page.setViewportSize(viewport)
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(300)
      await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: full })
    })
  const desktop = { width: 1440, height: 900 }
  const mobile = { width: 390, height: 844 }
  shot('home-desktop', '/', desktop)
  shot('course-desktop', '/courses/10/basic-technical-knowledge', desktop)
  shot('lesson-desktop', '/courses/12/network-hardware/1/ipv4-subnet-basics', desktop)
  shot('videos-desktop', '/videos', desktop)
  shot('video-detail-desktop', '/videos/fixture-video', desktop)
  shot('questions-desktop', '/questions', desktop)
  shot('question-set-desktop', '/questions/html-css-questions', desktop)
  shot('exercise-desktop', '/exercises/windows-create-user', desktop)
  shot('quiz-intro-desktop', '/quizzes/number-systems-quiz', desktop)
  shot('tools-subnet-desktop', '/tools/subnet-calculator', desktop)
  shot('tools-logic-desktop', '/tools/logic-gates', desktop)
  shot('tools-playground-desktop', '/tools/html-playground', desktop)
  shot('my-learning-desktop', '/my-learning', desktop)
  shot('home-mobile', '/', mobile)
  shot('home-mobile-dark', '/', mobile, true, 'dark')
  shot('home-desktop-dark', '/', desktop, true, 'dark')
  shot('lesson-desktop-dark', '/courses/12/network-hardware/1/ipv4-subnet-basics', desktop, true, 'dark')
  shot('tools-logic-desktop-dark', '/tools/logic-gates', desktop, true, 'dark')
  shot('course-mobile', '/courses/10/basic-technical-knowledge', mobile)
  shot('lesson-mobile', '/courses/10/basic-technical-knowledge/3/binary-numbers', mobile)
  shot('questions-mobile', '/questions', mobile)
  shot('tools-mobile', '/tools/number-converter', mobile)

  test('capture quiz in progress and results', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/quizzes/number-systems-quiz?mode=exam')
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    await page.getByRole('radio').first().check()
    await page.screenshot({ path: 'docs/screenshots/quiz-running-desktop.png' })
    await page.getByRole('button', { name: 'پایان و دیدن نتیجه' }).click()
    await page.getByRole('button', { name: 'بله، نتیجه را نشان بده' }).click()
    await page.waitForTimeout(200)
    await page.screenshot({ path: 'docs/screenshots/quiz-result-desktop.png', fullPage: true })
  })
})
