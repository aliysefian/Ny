import { expect, test } from '@playwright/test'
import { watchConsole } from './helpers'

test.describe('desktop', () => {
  test('home page is Persian RTL and navigation works', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('کامپیوتر را یاد بگیر')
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

  test('quiz (exam mode): answer, confirm, see results and review, retry', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/#/quizzes/html-css-quiz?mode=exam')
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

  test('timed quiz shows a countdown in exam mode', async ({ page }) => {
    await page.goto('/#/quizzes/ipv4-quiz?mode=exam')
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

test.describe('lesson workspace', () => {
  test('callouts, copyable code, table of contents and lesson bookmark', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/#/courses/12/network-hardware/1/ipv4-subnet-basics')
    await expect(page.getByRole('heading', { level: 1, name: 'آدرس IPv4 و ماسک زیرشبکه' })).toBeVisible()

    // callouts rendered from `[!…]` blockquotes
    await expect(page.getByRole('complementary', { name: 'اشتباه رایج' })).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'آنچه یاد گرفتیم' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'پیش‌نیازها' })).toBeVisible()

    // copy button on a code block
    await page.getByRole('button', { name: /کپی کد/ }).first().click()
    await expect(page.getByRole('status').filter({ hasText: 'کد کپی شد' })).toBeAttached()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('192.168.1.10')

    // table of contents: anchor scrolls + focuses the heading without changing the route
    const toc = page.getByRole('navigation', { name: 'فهرست این صفحه' }).first()
    await expect(toc).toBeVisible()
    await toc.getByRole('link', { name: 'محاسبهٔ آدرس‌ها' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'محاسبهٔ آدرس‌ها' })).toBeFocused()
    expect(page.url()).toContain('/ipv4-subnet-basics')

    // bookmark persists
    const save = page.getByRole('button', { name: /ذخیره: آدرس IPv4/ })
    await save.click()
    await expect(page.getByRole('button', { name: /حذف از ذخیره‌ها: آدرس IPv4/ })).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(page.getByRole('button', { name: /حذف از ذخیره‌ها: آدرس IPv4/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('mobile: the curriculum drawer lists modules and navigates', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/courses/10/basic-technical-knowledge/3/binary-numbers')
    await page.getByRole('button', { name: 'فهرست درس‌ها' }).click()
    const dialog = page.getByRole('dialog', { name: 'فهرست درس‌ها' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('link', { name: 'تبدیل عدد دهدهی به دودویی' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: 'تبدیل عدد دهدهی به دودویی' })).toBeVisible()
  })
})

test.describe('interactive lesson elements', () => {
  test('knowledge check gives instant feedback; marking a lesson read shows the next step', async ({ page }) => {
    await page.goto('/#/courses/10/basic-technical-knowledge/3/binary-numbers')
    const check = page.locator('[data-knowledge-check]').first()
    await expect(check).toBeVisible()
    await check.getByRole('button', { name: /۳/ }).click()
    await expect(check.getByRole('status')).toContainText('درست نبود')
    await check.getByRole('button', { name: 'دوباره' }).click()
    await check.getByRole('button', { name: /۵/ }).click()
    await expect(check.getByRole('status')).toContainText('درست است')

    await page.getByRole('button', { name: 'این درس را خواندم' }).click()
    const next = page.locator('[data-next-step]')
    await expect(next).toBeVisible()
    await expect(next.getByRole('link', { name: /درس بعدی/ })).toBeVisible()
    await next.getByRole('link', { name: /خودت را بسنج/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('مبنا')
  })
})

test.describe('quiz modes, question bank filters and tool explanations', () => {
  test('practice mode: immediate feedback after each answer, no timer, review links at the end', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/#/quizzes/html-css-quiz')
    await expect(page.getByRole('radio', { name: /حالت تمرینی/ })).toBeChecked()
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    await expect(page.getByText('زمان باقی‌مانده')).toHaveCount(0)
    await page.getByRole('radio').nth(1).check() // q1: correct answer is option index 1
    await expect(page.getByText('آفرین، درست جواب دادی.')).toBeVisible()
    await expect(page.getByText(/توضیح:/)).toBeVisible()
    await page.getByRole('button', { name: 'بعدی' }).click()
    await page.getByRole('radio').nth(0).check() // q2: wrong on purpose
    await expect(page.getByText('این جواب درست نبود.')).toBeVisible()
    await expect(page.getByText('پاسخ درست:')).toBeVisible()
    await page.getByRole('button', { name: 'پایان و دیدن نتیجه' }).click()
    await expect(page.getByRole('heading', { name: /^از ۸ سؤال، به ۱ سؤال پاسخ درست دادی\.$/ })).toBeFocused()
    await expect(page.getByRole('heading', { name: 'برای مرور' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'ساختار یک صفحهٔ HTML' })).toBeVisible()
    c.expectClean()
  })

  test('exam mode: unanswered questions can be jumped to from the confirmation dialog', async ({ page }) => {
    await page.goto('/#/quizzes/html-css-quiz?mode=exam')
    await page.getByRole('button', { name: 'شروع آزمون' }).click()
    await page.getByRole('radio').nth(0).check()
    await page.getByRole('button', { name: 'پایان و دیدن نتیجه' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('به ۷ سؤال هنوز جواب نداده‌ای')
    await dialog.getByRole('button', { name: 'رفتن به سؤال ۳' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(/سؤال ۳ از ۸/)).toBeVisible()
  })

  test('question bank: text search and answer-key filter live in the URL and show as removable chips', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/#/questions?q=%D9%85%D8%A7%D8%B3%DA%A9&answered=1')
    await expect(page.getByLabel('جست‌وجو در متن سؤال‌ها')).toHaveValue('ماسک')
    await expect(page.getByLabel('فقط سؤال‌های دارای پاسخ‌نامه')).toBeChecked()
    await expect(page.getByRole('status').filter({ hasText: 'مجموعه' })).toContainText(/سؤال در ۱ مجموعه/)
    await expect(page.getByRole('link', { name: 'نمونه سؤال HTML و CSS' })).toHaveCount(0)
    await page.getByRole('button', { name: 'حذف فیلتر جست‌وجو: ماسک' }).click()
    await expect(page).not.toHaveURL(/q=/)
    await expect(page).toHaveURL(/answered=1/)
    await expect(page.getByRole('link', { name: 'نمونه سؤال HTML و CSS' })).toBeVisible()
    await page.getByRole('button', { name: 'پاک کردن همه' }).click()
    await expect(page).not.toHaveURL(/answered=/)
    c.expectClean()
  })

  test('question bank filters collapse behind a button on phones', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/#/questions?grade=12')
    const toggle = page.getByRole('button', { name: /^فیلترها/ })
    await expect(toggle).toContainText('۱ فعال')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByLabel('پایهٔ تحصیلی')).toBeHidden()
    await toggle.click()
    await expect(page.getByLabel('پایهٔ تحصیلی')).toBeVisible()
  })

  test('subnet calculator explains the working step by step and resets', async ({ page }) => {
    const c = watchConsole(page)
    await page.goto('/#/tools/subnet-calculator')
    await expect(page.getByRole('heading', { name: 'چطور کار می‌کند؟' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'آدرس IPv4 و ماسک زیرشبکه' })).toBeVisible()
    await page.getByLabel('آدرس IPv4 با طول پیشوند یا ماسک').fill('10.0.5.77/28')
    const steps = page.getByRole('button', { name: 'روش حل قدم‌به‌قدم' })
    await expect(steps).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('آدرس شبکه = IP AND Mask')).toBeVisible()
    await expect(page.getByLabel('محاسبهٔ آدرس شبکه = IP AND Mask')).toContainText('00001010.00000000.00000101.01000000')
    await expect(page.getByText(/2\^4 = 16/)).toBeVisible()
    await page.getByRole('button', { name: 'بازنشانی' }).click()
    await expect(page.getByLabel('آدرس IPv4 با طول پیشوند یا ماسک')).toHaveValue('192.168.1.10/24')
    c.expectClean()
  })

  test('number converter shows the division table and logic gates describe the state in words', async ({ page }) => {
    await page.goto('/#/tools/number-converter')
    await expect(page.getByRole('table', { name: /جدول تقسیم/ })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: '13 ÷ 2' })).toContainText('6')
    await page.goto('/#/tools/logic-gates')
    await page.getByRole('switch', { name: /ورودی B/ }).click()
    await expect(page.getByText('وقتی A=۰ و B=۱ است، خروجی گیت AND برابر ۰ (خاموش) است.')).toBeVisible()
  })
})
