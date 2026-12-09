import { expect, test } from '@playwright/test'
import { hasHorizontalScroll, watchConsole } from './helpers'

test.describe('desktop', () => {
  test('home page is Persian RTL and navigation works', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('آموزش کامپیوتر')
    await expect(page).toHaveTitle(/آموزش کامپیوتر با ناهید یوسفیان/)
    const nav = page.getByRole('navigation', { name: 'منوی اصلی' })
    await nav.getByRole('link', { name: 'درس‌ها' }).click()
    await expect(page).toHaveURL(/#\/courses$/)
    await expect(page.getByRole('heading', { level: 1, name: 'درس‌ها' })).toBeFocused()
    await nav.getByRole('link', { name: 'بانک سؤالات' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'بانک سؤالات' })).toBeVisible()
    await nav.getByRole('button', { name: 'بیشتر' }).click()
    await page.getByRole('navigation', { name: 'منوی اصلی' }).getByRole('link', { name: 'ابزارهای آموزشی' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'ابزارهای آموزشی' })).toBeVisible()
    c.expectClean()
  })

  test('grade entry points lead to the grade pages', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'درس‌های پایهٔ یازدهم' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'درس‌های پایهٔ یازدهم' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'پیاده‌سازی سیستم‌های اطلاعاتی و طراحی وب' })).toBeVisible()
  })

  test('global search: keyboard navigation, Persian normalisation, full results page', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const box = page.getByRole('combobox')
    await expect(box).toBeFocused()
    await box.fill('مبناهاي عددي') // Arabic yeh
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/#\/(courses|quizzes|questions|tools)\//)
    // empty state
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox').fill('zzzzqqqq')
    await expect(page.getByText('چیزی پیدا نشد')).toBeVisible()
    await page.keyboard.press('Escape')
    // full page, English term + typo tolerance
    await page.goto('/#/search?q=subnnet')
    await expect(page.getByRole('link', { name: 'ماشین‌حساب زیرشبکه IPv4' })).toBeVisible()
    c.expectClean()
  })

  test('opening a course, reading a lesson and marking it read persists after refresh', async ({ page }) => {
    await page.goto('/#/courses/10/basic-technical-knowledge')
    await page.getByRole('main').getByRole('link', { name: 'سیستم اعداد دودویی' }).last().click()
    await expect(page.getByRole('heading', { level: 1, name: 'سیستم اعداد دودویی' })).toBeVisible()
    await page.getByRole('button', { name: /این درس را خواندم/ }).click()
    await page.reload()
    await expect(page.getByRole('button', { name: /انجام شد/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('exercise steps can be completed and survive a reload', async ({ page }) => {
    await page.goto('/#/exercises/windows-create-user')
    const steps = page.getByRole('checkbox')
    await steps.nth(0).click()
    await steps.nth(1).click()
    await expect(page.getByRole('status').filter({ hasText: 'مرحله' })).toContainText('۲ از ۶')
    await page.reload()
    await expect(steps.nth(0)).toBeChecked()
    await expect(steps.nth(2)).not.toBeChecked()
    await page.getByRole('button', { name: 'نمایش پاسخ نمونه' }).click()
    await expect(page.locator('pre').first()).toContainText('net user')
  })

  test('quiz: answer, confirm, see results and review, retry', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/#/quizzes/html-css-quiz')
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    for (let i = 0; i < 8; i++) {
      await page.getByRole('radio').nth(1).check() // second option / "false"
      if (i < 7) await page.getByRole('button', { name: 'بعدی' }).click()
    }
    await page.getByRole('button', { name: 'پایان و دیدن نتیجه' }).click()
    await expect(page.getByRole('dialog')).toContainText('به همهٔ سؤال‌ها جواب داده‌ای')
    await page.getByRole('button', { name: 'بله، نتیجه را نشان بده' }).click()
    await expect(page.getByRole('heading', { name: /^از ۸ سؤال، به [۰-۹]+ سؤال پاسخ درست دادی\.$/ })).toBeFocused()
    await expect(page.getByText('مرور پاسخ‌ها')).toBeVisible()
    await expect(page.getByText(/توضیح:/).first()).toBeVisible()
    await page.reload()
    await page.goto('/#/my-learning')
    await expect(page.getByRole('link', { name: 'آزمون HTML و CSS' }).first()).toBeVisible()
    c.expectClean()
  })

  test('timed quiz shows a countdown', async ({ page }) => {
    await page.goto('/#/quizzes/ipv4-quiz')
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    await expect(page.getByText('زمان باقی‌مانده')).toBeVisible()
    await expect(page.locator('bdi').first()).toContainText('۰۹:')
  })

  test('saving a resource and finding it in «یادگیری من»', async ({ page }) => {
    await page.goto('/#/resources')
    await page.getByRole('button', { name: /ذخیره: جزوهٔ آزمایشی/ }).click()
    await page.reload()
    await expect(page.getByRole('button', { name: /حذف از ذخیره‌ها: جزوهٔ آزمایشی/ })).toHaveAttribute('aria-pressed', 'true')
    await page.goto('/#/my-learning')
    await expect(page.getByRole('link', { name: 'جزوهٔ آزمایشی' })).toBeVisible()
    const download = page.waitForEvent('download')
    await page.goto('/#/resources')
    await page.getByRole('link', { name: /دانلود/ }).click()
    expect((await download).suggestedFilename()).toBe('fixture.pdf')
  })

  test('direct navigation to deep routes works and bad routes show a friendly page', async ({ page }) => {
    await page.goto('/#/courses/12/network-hardware/1/ipv4-subnet-basics')
    await expect(page.getByRole('heading', { level: 1, name: 'آدرس IPv4 و ماسک زیرشبکه' })).toBeVisible()
    await page.goto('/#/questions/ipv4-questions/q3')
    await expect(page.getByRole('heading', { level: 1, name: /سؤال ۳ از ۵/ })).toBeVisible()
    await page.goto('/#/nope/nothing')
    await expect(page.getByRole('heading', { level: 1, name: 'صفحه پیدا نشد' })).toBeVisible()
  })

  test('video detail: click-to-load player with Aparat fallback link', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (r) => requests.push(r.url()))
    await page.route('https://www.aparat.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>aparat stub</p>' }))
    await page.goto('/#/videos')
    await expect(page.locator('iframe')).toHaveCount(0)
    await page.getByRole('link', { name: 'ویدیوی آزمایشی مبنای دودویی' }).first().click()
    await expect(page.locator('iframe')).toHaveCount(0)
    expect(requests.some((u) => u.includes('aparat.com'))).toBe(false)
    await page.getByRole('button', { name: /پخش ویدیو/ }).click()
    await expect(page.locator('iframe')).toHaveAttribute('src', /aparat\.com\/video\/video\/embed\/videohash\/abc123XYZ\/vt\/frame$/)
    await expect(page.getByRole('link', { name: /مشاهده در آپارات/ })).toHaveAttribute('href', 'https://www.aparat.com/v/abc123XYZ')
  })

  test('export and import learning progress', async ({ page }) => {
    await page.goto('/#/courses/10/basic-technical-knowledge/3/binary-numbers')
    await page.getByRole('button', { name: /این درس را خواندم/ }).click()
    await page.goto('/#/my-learning')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /ذخیرهٔ پیشرفت/ }).click()
    const file = await (await download).path()
    await page.getByRole('button', { name: /پاک کردن همهٔ اطلاعات/ }).click()
    await page.getByRole('button', { name: 'بله، پاک کن' }).click()
    await expect(page.getByText('بعد از خواندن هر درس‌نامه')).toBeVisible()
    await page.getByLabel('انتخاب فایل پیشرفت').setInputFiles(file)
    await expect(page.getByText('پیشرفت با موفقیت بازیابی شد.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'سیستم اعداد دودویی' }).first()).toBeVisible()
    await page.getByLabel('انتخاب فایل پیشرفت').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1}') })
    await expect(page.getByText('اطلاعات داخل فایل کامل یا درست نیست.')).toBeVisible()
  })

  test('print mode hides answers unless requested', async ({ page }) => {
    await page.goto('/#/questions/binary-number-system-questions')
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByText('پاسخ‌نامه')).toBeHidden()
    await expect(page.locator('.print-answer').first()).toBeHidden()
    await expect(page.getByText('نام و نام خانوادگی')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'منوی اصلی' })).toBeHidden()
    await page.emulateMedia({ media: 'screen' })
    await expect(page.locator('.print-answer').first()).toBeHidden() // collapsed on screen
  })
})

test.describe('keyboard and dialogs', () => {
  test('skip link, focus return and no layout movement when dialogs open', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'پرش به محتوای اصلی' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()

    const heading = page.locator('h1')
    const before = await heading.boundingBox()
    const trigger = page.getByRole('button', { name: 'جست‌وجو در سایت' })
    await trigger.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    const during = await heading.boundingBox()
    expect(during).toEqual(before)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(trigger).toBeFocused()
    expect(await heading.boundingBox()).toEqual(before)

    await page.getByRole('navigation', { name: 'منوی اصلی' }).getByRole('button', { name: 'بیشتر' }).click()
    expect(await heading.boundingBox()).toEqual(before)
    await page.keyboard.press('Escape')
  })

  test('number converter tool works from the keyboard', async ({ page }) => {
    await page.goto('/#/tools/number-converter')
    const input = page.getByLabel('عدد', { exact: true })
    await input.fill('۱۰۱۱')
    await page.getByLabel('دودویی (مبنای ۲)').first().check()
    await expect(page.getByRole('term').filter({ hasText: 'دهدهی' }).locator('xpath=following-sibling::dd')).toHaveText('11')
    await input.fill('12')
    await expect(page.getByText('«2» در مبنای 2 مجاز نیست')).toBeVisible()
  })
})
