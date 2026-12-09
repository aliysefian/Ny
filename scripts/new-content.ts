/**
 * Local-only content generator: asks a few questions and writes a valid Markdown/YAML file into content/.
 * It does not touch the deployed site; publish by committing the new file (see docs/CONTENT_GUIDE_FA.md).
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { loadContent } from './lib/content-loader.ts'
import { parseAparat } from '../src/lib/aparat.ts'

const rl = createInterface({ input: stdin, output: stdout })
// Line iterator (instead of rl.question) so it also works when answers are piped in.
const lines = rl[Symbol.asyncIterator]()
const ask = async (q: string, def = '') => {
  stdout.write(def ? `${q} [${def}] ` : `${q} `)
  const { value } = await lines.next()
  return String(value ?? '').trim() || def
}
const today = new Date().toISOString().slice(0, 10)
const yamlStr = (s: string) => JSON.stringify(s)

const { bundle } = loadContent({ contentDir: 'content', publicDir: 'public', includeDrafts: true })

async function pickCourse() {
  console.log('\nدرس‌ها:')
  bundle.courses.forEach((c, i) => console.log(`  ${i + 1}) ${c.title} (پایهٔ ${c.grade})`))
  const course = bundle.courses[Number(await ask('شمارهٔ درس؟')) - 1]
  if (!course) throw new Error('شمارهٔ درس درست نیست')
  const module = Number(await ask('شمارهٔ پودمان؟', '1'))
  return { course, module }
}

function write(path: string, text: string) {
  const full = join('content', path)
  if (existsSync(full)) throw new Error(`فایل ${full} از قبل وجود دارد`)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, text)
  console.log(`\n✅ ساخته شد: ${full}\nحالا «pnpm validate» را اجرا کن.`)
}

const kind = await ask('چه چیزی اضافه کنیم؟ (video / lesson / announcement)', 'video')
try {
  if (kind === 'video') {
    const id = await ask('شناسهٔ انگلیسی (مثلاً binary-intro):')
    const title = await ask('عنوان ویدیو:')
    const link = await ask('نشانی آپارات یا شناسهٔ ویدیو:')
    if (!parseAparat(link)) throw new Error('نشانی آپارات معتبر نیست (مثال: https://www.aparat.com/v/abc123)')
    const { course, module } = await pickCourse()
    const duration = await ask('مدت (مثلاً 12:30، اختیاری):')
    const desc = await ask('توضیح کوتاه:')
    write(
      `videos/${id}.md`,
      `---\nid: ${id}\ntitle: ${yamlStr(title)}\naparat: ${yamlStr(link)}\ngrade: ${course.grade}\ncourse: ${course.id}\nmodule: ${module}\n${duration ? `duration: ${yamlStr(duration)}\n` : ''}updated: ${today}\n---\n${desc}\n`,
    )
  } else if (kind === 'lesson') {
    const id = await ask('شناسهٔ انگلیسی (مثلاً windows-users):')
    const title = await ask('عنوان درس‌نامه:')
    const { course, module } = await pickCourse()
    write(
      `courses/grade-${course.grade}/${course.id}/lessons/${id}.md`,
      `---\nid: ${id}\ntitle: ${yamlStr(title)}\ngrade: ${course.grade}\ncourse: ${course.id}\nmodule: ${module}\norder: 1\ndifficulty: beginner\nestimatedMinutes: 15\nobjectives:\n  - هدف اول\nupdated: ${today}\n---\n## عنوان بخش اول\n\nمتن درس را اینجا بنویس.\n`,
    )
  } else if (kind === 'announcement') {
    const id = await ask('شناسهٔ انگلیسی (مثلاً exam-date):')
    const title = await ask('عنوان اطلاعیه:')
    const body = await ask('متن اطلاعیه:')
    write(`announcements/${id}.md`, `---\nid: ${id}\ntitle: ${yamlStr(title)}\ndate: ${today}\n---\n${body}\n`)
  } else throw new Error('نوع نامعتبر است')
} catch (e) {
  console.error(`\n❌ ${(e as Error).message}`)
  process.exitCode = 1
} finally {
  rl.close()
}
