/**
 * Renders public/og-image.png (1200×630), the preview image shown when a link to the site is shared.
 * Re-run after changing the site title or tagline:  pnpm exec tsx scripts/make-og-image.ts
 */
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { parse } from 'yaml'

const site = parse(readFileSync('content/site.yaml', 'utf8')) as { title: string; tagline: string }
const font = readFileSync('public/fonts/Vazirmatn-Variable.woff2').toString('base64')

const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
@font-face { font-family: V; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0 }
body { width: 1200px; height: 630px; font-family: V, sans-serif; color: #0f172a; background: linear-gradient(135deg, #eef2ff 0%, #f8fafc 60%); display: flex; align-items: center; padding: 0 96px; position: relative; overflow: hidden }
.bar { position: absolute; inset-block: 0; inset-inline-start: 0; width: 24px; background: #4f46e5 }
.badge { display: inline-block; background: #4f46e5; color: #fff; font-weight: 800; font-size: 34px; padding: 8px 28px; border-radius: 999px; margin-bottom: 36px }
h1 { font-size: 88px; line-height: 1.3; font-weight: 900; max-width: 960px }
p { margin-top: 28px; font-size: 44px; color: #3730a3; font-weight: 600 }
.code { position: absolute; left: 64px; bottom: 28px; font-family: monospace; font-size: 120px; color: #c7d2fe; direction: ltr }
</style></head><body><div class="bar"></div><div><span class="badge">رشتهٔ کامپیوتر · هنرستان</span><h1>${site.title}</h1><p>${site.tagline}</p></div><div class="code">&lt;/&gt;</div></body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(html)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: 'public/og-image.png' })
await browser.close()
console.log('wrote public/og-image.png')
