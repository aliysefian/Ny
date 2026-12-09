import { resolve } from 'node:path'
import { loadContent } from './lib/content-loader.ts'

const root = process.cwd()
const contentDir = resolve(root, process.env.CONTENT_DIR ?? 'content')
const publicDir = resolve(root, process.env.PUBLIC_DIR ?? 'public')

const { errors, warnings, counts } = loadContent({ contentDir, publicDir, includeDrafts: true })

for (const w of warnings) console.warn(`⚠️  ${w.file}\n    ${w.message}`)
for (const e of errors) console.error(`❌ ${e.file}\n    ${e.message}`)

console.log('\nتعداد محتوا:', Object.entries(counts).map(([k, v]) => `${k}=${v}`).join('  '))
if (errors.length) {
  console.error(`\n${errors.length} خطا در محتوا پیدا شد. لطفاً آن‌ها را اصلاح کنید.`)
  process.exit(1)
}
console.log('✅ همهٔ محتوا معتبر است.')
