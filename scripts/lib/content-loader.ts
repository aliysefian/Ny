/**
 * Build-time content pipeline: reads content/**, validates everything with Zod,
 * checks cross references and local assets, and returns a bundle for the app.
 * Used by the Vite plugin, `pnpm validate` and the content generator.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { parse as parseYaml } from 'yaml'
import type { ZodType } from 'zod'
import {
  announcementSchema,
  courseSchema,
  exerciseSchema,
  gradeInfoSchema,
  lessonSchema,
  projectSchema,
  questionSetSchema,
  quizSchema,
  resourceSchema,
  siteSchema,
  teacherSchema,
  videoSchema,
  type ContentBundle,
} from '../../src/schemas/content.ts'

export interface ContentIssue {
  file: string
  message: string
}

export interface LoadResult {
  bundle: ContentBundle
  errors: ContentIssue[]
  warnings: ContentIssue[]
  counts: Record<string, number>
}

export interface LoadOptions {
  contentDir: string
  publicDir: string
  /** Include items with `published: false` (used by the validator and tests). */
  includeDrafts?: boolean
}

function walk(dir: string, ext: RegExp): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full, ext))
    else if (ext.test(full)) out.push(full)
  }
  return out
}

function splitFrontmatter(raw: string): { data: unknown; body: string } {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) throw new Error('بالای فایل باید بخش اطلاعات (بین دو خط ---) وجود داشته باشد')
  return { data: parseYaml(match[1] ?? ''), body: (match[2] ?? '').trim() }
}

export function loadContent(options: LoadOptions): LoadResult {
  const { contentDir, publicDir, includeDrafts = false } = options
  const errors: ContentIssue[] = []
  const warnings: ContentIssue[] = []
  const rel = (f: string) => relative(contentDir, f).split('\\').join('/')
  const fail = (file: string, message: string) => errors.push({ file: rel(file), message })

  function parseWith<T>(file: string, schema: ZodType<T>, data: unknown): T | null {
    const result = schema.safeParse(data)
    if (result.success) return result.data
    for (const issue of result.error.issues) {
      const path = issue.path.length ? `«${issue.path.join('.')}» ` : ''
      fail(file, `${path}${issue.message}`)
    }
    return null
  }

  function readYaml(file: string): unknown {
    try {
      return parseYaml(readFileSync(file, 'utf8'))
    } catch (e) {
      fail(file, `خطا در خواندن YAML: ${(e as Error).message.split('\n')[0]}`)
      return undefined
    }
  }

  function readMarkdown(file: string): { data: unknown; body: string } | null {
    try {
      return splitFrontmatter(readFileSync(file, 'utf8'))
    } catch (e) {
      fail(file, (e as Error).message.split('\n')[0] ?? 'خطا در خواندن فایل')
      return null
    }
  }

  function loadYamlList<T>(dir: string, schema: ZodType<T>): { item: T; file: string }[] {
    const list: { item: T; file: string }[] = []
    for (const file of walk(join(contentDir, dir), /\.ya?ml$/)) {
      const data = readYaml(file)
      if (data === undefined) continue
      const item = parseWith(file, schema, data)
      if (item) list.push({ item, file })
    }
    return list
  }

  function loadMarkdownList<T>(dir: string, schema: ZodType<T>, filter: RegExp = /\.md$/): { item: T & { body: string }; file: string }[] {
    const list: { item: T & { body: string }; file: string }[] = []
    for (const file of walk(join(contentDir, dir), filter)) {
      const parsed = readMarkdown(file)
      if (!parsed) continue
      const item = parseWith(file, schema, parsed.data)
      if (item) list.push({ item: { ...item, body: parsed.body }, file })
    }
    return list
  }

  /* ----------------------------- singletons ----------------------------- */
  const siteFile = join(contentDir, 'site.yaml')
  const teacherFile = join(contentDir, 'teacher.yaml')
  const site = parseWith(siteFile, siteSchema, existsSync(siteFile) ? readYaml(siteFile) : undefined)
  const teacher = parseWith(teacherFile, teacherSchema, existsSync(teacherFile) ? readYaml(teacherFile) : undefined)

  const grades = loadYamlList('grades', gradeInfoSchema)
  const courses = loadMarkdownList('courses', courseSchema, /(^|[\\/])course\.md$/)
  const lessons = loadMarkdownList('courses', lessonSchema, /[\\/]lessons[\\/].*\.md$/)
  const videos = loadMarkdownList('videos', videoSchema)
  const questionSets = loadYamlList('questions', questionSetSchema)
  const exercises = loadMarkdownList('exercises', exerciseSchema)
  const quizzes = loadYamlList('quizzes', quizSchema)
  const resources = loadYamlList('resources', resourceSchema)
  const projects = loadMarkdownList('projects', projectSchema)
  const announcements = loadMarkdownList('announcements', announcementSchema)

  /* ------------------------- duplicate ids / names ------------------------ */
  function checkDuplicates(label: string, list: { item: { id: string }; file: string }[]) {
    const seen = new Map<string, string>()
    for (const { item, file } of list) {
      const prev = seen.get(item.id)
      if (prev) fail(file, `شناسهٔ «${item.id}» تکراری است (${label}؛ قبلاً در ${prev} استفاده شده)`)
      else seen.set(item.id, rel(file))
      const stem = basename(file).replace(/\.(md|ya?ml)$/, '')
      if (stem !== item.id && stem !== 'course') warnings.push({ file: rel(file), message: `بهتر است نام فایل با شناسه (${item.id}) یکی باشد` })
    }
  }
  checkDuplicates('درس', courses)
  checkDuplicates('درس‌نامه', lessons)
  checkDuplicates('ویدیو', videos)
  checkDuplicates('مجموعه سؤال', questionSets)
  checkDuplicates('تمرین', exercises)
  checkDuplicates('آزمون', quizzes)
  checkDuplicates('منبع', resources)
  checkDuplicates('پروژه', projects)
  checkDuplicates('اطلاعیه', announcements)

  const seenGrades = new Set<number>()
  for (const { item, file } of grades) {
    if (seenGrades.has(item.grade)) fail(file, `پایهٔ ${item.grade} بیش از یک بار تعریف شده است`)
    seenGrades.add(item.grade)
  }
  for (const { item, file } of questionSets) {
    const ids = new Set<string>()
    for (const q of item.questions) {
      if (ids.has(q.id)) fail(file, `شناسهٔ سؤال «${q.id}» در این فایل تکراری است`)
      ids.add(q.id)
    }
  }
  for (const { item, file } of quizzes) {
    const ids = new Set<string>()
    for (const q of item.questions) {
      if (ids.has(q.id)) fail(file, `شناسهٔ سؤال «${q.id}» در این آزمون تکراری است`)
      ids.add(q.id)
    }
  }

  /* ------------------------------ references ------------------------------ */
  const courseMap = new Map(courses.map((c) => [c.item.id, c.item]))
  const idSets = {
    lesson: new Set(lessons.map((l) => l.item.id)),
    video: new Set(videos.map((l) => l.item.id)),
    exercise: new Set(exercises.map((l) => l.item.id)),
    quiz: new Set(quizzes.map((l) => l.item.id)),
    questionSet: new Set(questionSets.map((l) => l.item.id)),
    resource: new Set(resources.map((l) => l.item.id)),
  }

  function checkCourse(file: string, grade: number | undefined, course: string | undefined, module: number | undefined) {
    if (!course) return
    const c = courseMap.get(course)
    if (!c) return fail(file, `درس «${course}» پیدا نشد (در پوشهٔ courses تعریف نشده است)`)
    if (grade !== undefined && c.grade !== grade) fail(file, `پایهٔ ${grade} با پایهٔ درس «${course}» (${c.grade}) هم‌خوانی ندارد`)
    if (module !== undefined && !c.modules.some((m) => m.number === module)) fail(file, `پودمان ${module} در درس «${course}» تعریف نشده است`)
  }
  function checkRefs(file: string, kind: keyof typeof idSets, label: string, ids: readonly string[]) {
    for (const id of ids) if (!idSets[kind].has(id)) fail(file, `${label} «${id}» پیدا نشد`)
  }

  for (const { item, file } of courses) {
    const nums = item.modules.map((m) => m.number)
    if (new Set(nums).size !== nums.length) fail(file, 'شمارهٔ پودمان‌ها تکراری است')
    if (!file.includes(`grade-${item.grade}`)) fail(file, `این درس باید داخل پوشهٔ grade-${item.grade} باشد`)
  }
  for (const { item, file } of lessons) {
    checkCourse(file, item.grade, item.course, item.module)
    checkRefs(file, 'video', 'ویدیو', item.videos)
    checkRefs(file, 'exercise', 'تمرین', item.exercises)
    checkRefs(file, 'questionSet', 'مجموعه سؤال', item.questionSets)
    checkRefs(file, 'quiz', 'آزمون', item.quizzes)
    checkRefs(file, 'resource', 'منبع', item.resources)
  }
  for (const { item, file } of videos) {
    checkCourse(file, item.grade, item.course, item.module)
    checkRefs(file, 'lesson', 'درس‌نامه', item.lessons)
    checkRefs(file, 'exercise', 'تمرین', item.exercises)
    checkRefs(file, 'resource', 'منبع', item.resources)
  }
  for (const { item, file } of questionSets) {
    checkCourse(file, item.grade, item.course, item.module)
    for (const q of item.questions) checkRefs(file, 'lesson', `درس‌نامهٔ سؤال ${q.id}:`, q.lessons)
  }
  for (const { item, file } of exercises) {
    checkCourse(file, item.grade, item.course, item.module)
    checkRefs(file, 'lesson', 'درس‌نامه', item.lessons)
  }
  for (const { item, file } of quizzes) {
    checkCourse(file, item.grade, item.course, item.module)
    checkRefs(file, 'lesson', 'درس‌نامه', item.lessons)
  }
  for (const { item, file } of resources) checkCourse(file, item.grade, item.course, item.module)
  for (const { item, file } of projects) checkCourse(file, item.grade, item.course, undefined)

  /* ------------------------------ local assets ----------------------------- */
  const assetExists = (path: string) => existsSync(join(publicDir, path))
  function checkAsset(file: string, path: string | undefined) {
    if (path && !assetExists(path)) fail(file, `فایل «${path}» در پوشهٔ public پیدا نشد`)
  }
  if (teacher) checkAsset(teacherFile, teacher.photo)
  for (const { item, file } of videos) checkAsset(file, item.thumbnail)
  for (const { item, file } of questionSets) for (const q of item.questions) checkAsset(file, q.image?.src)
  for (const { item, file } of resources) checkAsset(file, item.file)

  /* ------------------------------- bundle -------------------------------- */
  const keep = <T extends { published: boolean }>(list: { item: T }[]) =>
    list.map((x) => x.item).filter((x) => includeDrafts || x.published)

  const resourceItems = keep(resources).map((r) => {
    if (!r.file || !assetExists(r.file)) return r
    return { ...r, sizeBytes: statSync(join(publicDir, r.file)).size }
  })

  const emptySite = { title: '', tagline: '', description: '', teacherName: '' }
  const bundle: ContentBundle = {
    site: site ?? emptySite,
    teacher: teacher ?? { name: '', subjects: [], interests: [], contact: {}, social: [] },
    grades: grades.map((g) => g.item).sort((a, b) => a.grade - b.grade),
    courses: keep(courses).sort((a, b) => a.grade - b.grade || a.order - b.order),
    lessons: keep(lessons).sort((a, b) => a.module - b.module || a.order - b.order),
    videos: keep(videos),
    questionSets: keep(questionSets),
    exercises: keep(exercises),
    quizzes: keep(quizzes),
    resources: resourceItems,
    projects: keep(projects),
    announcements: keep(announcements).sort((a, b) => (b.date > a.date ? 1 : -1)),
  }

  const counts = Object.fromEntries(
    Object.entries(bundle)
      .filter(([, v]) => Array.isArray(v))
      .map(([k, v]) => [k, (v as unknown[]).length]),
  )
  return { bundle, errors, warnings, counts }
}
