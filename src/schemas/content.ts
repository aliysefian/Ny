import { z } from 'zod'
import { parseAparat } from '../lib/aparat.ts'

/** Lowercase latin slug: used for every content id and every reference. */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'شناسه باید فقط شامل حروف کوچک انگلیسی، عدد و خط تیره باشد (مثلاً windows-user-management)')

export const gradeSchema = z.union([z.literal(10), z.literal(11), z.literal(12)], {
  error: 'پایه باید یکی از ۱۰، ۱۱ یا ۱۲ باشد',
})
export type Grade = z.infer<typeof gradeSchema>

export const difficultySchema = z.enum(['beginner', 'intermediate', 'advanced'])
export type Difficulty = z.infer<typeof difficultySchema>

export const examTermSchema = z.enum(['first', 'second', 'module', 'retake', 'practice'])
export type ExamTerm = z.infer<typeof examTermSchema>

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاریخ باید به شکل 2025-01-31 نوشته شود')

/** Local asset path relative to `public/` (e.g. images/a.webp or downloads/a.pdf). */
export const assetPath = z
  .string()
  .regex(/^(images|downloads)\/[\w./-]+$/, 'مسیر فایل باید با images/ یا downloads/ شروع شود')
  .refine((v) => !v.includes('..'), 'مسیر فایل نباید شامل .. باشد')

export const httpsUrl = z
  .string()
  .url('نشانی اینترنتی معتبر نیست')
  .refine((v) => v.startsWith('https://'), 'فقط نشانی‌های https پذیرفته می‌شوند')

const published = z.boolean().default(true)
const moduleNumber = z.number().int().min(1).max(12)

/* ----------------------------- site / teacher ----------------------------- */

export const siteSchema = z
  .object({
    title: z.string().min(1),
    tagline: z.string().min(1),
    description: z.string().min(1),
    teacherName: z.string().min(1),
    /**
     * Public URL of the deployed site (SITE_URL in CI overrides it). http is allowed here because the domain may
     * not have a certificate yet; switch to https as soon as it has one (canonical URLs and the sitemap use it).
     */
    url: z
      .string()
      .url('نشانی اینترنتی معتبر نیست')
      .refine((v) => /^https?:\/\//.test(v), 'نشانی سایت باید با https:// (یا موقتاً http://) شروع شود')
      .optional(),
  })
  .strict()

export const teacherSchema = z
  .object({
    name: z.string().min(1),
    photo: assetPath.optional(),
    photoAlt: z.string().optional(),
    introduction: z.string().optional(),
    philosophy: z.string().optional(),
    subjects: z.array(z.string().min(1)).default([]),
    experience: z.string().optional(),
    interests: z.array(z.string().min(1)).default([]),
    contact: z
      .object({
        email: z.string().email().optional(),
        phone: z.string().optional(),
        note: z.string().optional(),
      })
      .strict()
      .default({}),
    aparatChannel: httpsUrl.optional(),
    social: z.array(z.object({ label: z.string().min(1), url: httpsUrl }).strict()).default([]),
  })
  .strict()

export const gradeInfoSchema = z
  .object({
    grade: gradeSchema,
    title: z.string().min(1),
    description: z.string().min(1),
  })
  .strict()

/* --------------------------------- courses -------------------------------- */

export const courseSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    grade: gradeSchema,
    summary: z.string().min(1),
    order: z.number().int().default(100),
    /** false until the module names have been checked against the official textbook. */
    curriculumVerified: z.boolean().default(false),
    modules: z
      .array(
        z
          .object({
            number: moduleNumber,
            title: z.string().min(1).optional(),
            summary: z.string().optional(),
          })
          .strict(),
      )
      .min(1),
    published,
  })
  .strict()

export const lessonSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    grade: gradeSchema,
    course: idSchema,
    module: moduleNumber,
    order: z.number().int().default(1),
    difficulty: difficultySchema.default('beginner'),
    estimatedMinutes: z.number().int().positive().optional(),
    objectives: z.array(z.string().min(1)).default([]),
    /** Plain-text prior knowledge («پیش‌نیازها»), shown before the lesson body. */
    prerequisites: z.array(z.string().min(1)).default([]),
    /** Short recap shown at the end as «آنچه یاد گرفتیم» (markdown allowed). */
    summary: z.string().optional(),
    updated: isoDate.optional(),
    videos: z.array(idSchema).default([]),
    exercises: z.array(idSchema).default([]),
    questionSets: z.array(idSchema).default([]),
    quizzes: z.array(idSchema).default([]),
    resources: z.array(idSchema).default([]),
    published,
  })
  .strict()

/* --------------------------------- videos --------------------------------- */

export const videoSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    aparat: z
      .string()
      .refine((v) => parseAparat(v) !== null, 'شناسه یا نشانی آپارات معتبر نیست. از «کد پخش» یا نشانی aparat.com/v/... استفاده کنید'),
    grade: gradeSchema,
    course: idSchema,
    module: moduleNumber,
    /** Display text such as "12:30". */
    duration: z.string().regex(/^\d{1,2}(:\d{2}){1,2}$/, 'مدت ویدیو را به شکل 12:30 بنویسید').optional(),
    thumbnail: assetPath.optional(),
    objectives: z.array(z.string().min(1)).default([]),
    lessons: z.array(idSchema).default([]),
    exercises: z.array(idSchema).default([]),
    resources: z.array(idSchema).default([]),
    updated: isoDate.optional(),
    published,
  })
  .strict()

/* -------------------------------- questions ------------------------------- */

export const questionTypeSchema = z.enum(['mcq', 'truefalse', 'short', 'descriptive', 'practical'])
export type QuestionType = z.infer<typeof questionTypeSchema>

export const questionSchema = z
  .object({
    id: idSchema,
    type: questionTypeSchema,
    text: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(6).optional(),
    /** mcq: zero-based index of the correct option. truefalse: true/false. */
    correct: z.union([z.number().int().min(0), z.boolean()]).optional(),
    answer: z.string().optional(),
    explanation: z.string().optional(),
    score: z.number().positive().optional(),
    difficulty: difficultySchema.default('beginner'),
    code: z.object({ language: z.string().min(1), text: z.string().min(1) }).strict().optional(),
    image: z.object({ src: assetPath, alt: z.string().min(1, 'متن جایگزین تصویر الزامی است') }).strict().optional(),
    lessons: z.array(idSchema).default([]),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (q.type === 'mcq') {
      if (!q.options) ctx.addIssue({ code: 'custom', message: 'سؤال چهارگزینه‌ای باید options داشته باشد', path: ['options'] })
      else if (typeof q.correct !== 'number' || q.correct >= q.options.length)
        ctx.addIssue({ code: 'custom', message: 'correct باید شماره گزینهٔ درست باشد (از صفر شروع می‌شود)', path: ['correct'] })
    } else if (q.type === 'truefalse') {
      if (typeof q.correct !== 'boolean')
        ctx.addIssue({ code: 'custom', message: 'برای سؤال درست/نادرست، correct باید true یا false باشد', path: ['correct'] })
    } else if (!q.answer) {
      ctx.addIssue({ code: 'custom', message: 'این نوع سؤال باید پاسخ (answer) داشته باشد', path: ['answer'] })
    }
  })
export type Question = z.infer<typeof questionSchema>

export const questionSetSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    description: z.string().optional(),
    grade: gradeSchema,
    course: idSchema,
    module: moduleNumber.optional(),
    term: examTermSchema.default('practice'),
    questions: z.array(questionSchema).min(1),
    published,
  })
  .strict()

/* -------------------------------- exercises ------------------------------- */

export const exerciseCategorySchema = z.enum([
  'windows',
  'linux',
  'networking',
  'programming',
  'python',
  'html-css',
  'databases',
  'hardware',
  'office',
  'security',
])
export type ExerciseCategory = z.infer<typeof exerciseCategorySchema>

export const exerciseSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    category: exerciseCategorySchema,
    grade: gradeSchema,
    course: idSchema,
    module: moduleNumber.optional(),
    difficulty: difficultySchema.default('beginner'),
    estimatedMinutes: z.number().int().positive(),
    objective: z.string().min(1),
    prerequisites: z.array(z.string().min(1)).default([]),
    tools: z.array(z.string().min(1)).default([]),
    steps: z.array(z.string().min(1)).min(1),
    expectedOutput: z.string().min(1),
    criteria: z.array(z.string().min(1)).min(1),
    notes: z.array(z.string().min(1)).default([]),
    sampleAnswer: z.string().optional(),
    lessons: z.array(idSchema).default([]),
    updated: isoDate.optional(),
    published,
  })
  .strict()

/* --------------------------------- quizzes -------------------------------- */

export const quizQuestionSchema = z
  .object({
    id: idSchema,
    type: z.enum(['mcq', 'truefalse']),
    text: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(6).optional(),
    correct: z.union([z.number().int().min(0), z.boolean()]),
    explanation: z.string().min(1, 'برای هر سؤال آزمون، توضیح پاسخ بنویسید'),
    code: z.object({ language: z.string().min(1), text: z.string().min(1) }).strict().optional(),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (q.type === 'mcq') {
      if (!q.options) ctx.addIssue({ code: 'custom', message: 'options الزامی است', path: ['options'] })
      else if (typeof q.correct !== 'number' || q.correct >= q.options.length)
        ctx.addIssue({ code: 'custom', message: 'correct باید شماره گزینهٔ درست باشد', path: ['correct'] })
    } else if (typeof q.correct !== 'boolean') {
      ctx.addIssue({ code: 'custom', message: 'correct باید true یا false باشد', path: ['correct'] })
    }
  })
export type QuizQuestion = z.infer<typeof quizQuestionSchema>

export const quizSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    description: z.string().optional(),
    grade: gradeSchema,
    course: idSchema,
    module: moduleNumber.optional(),
    timeLimitMinutes: z.number().int().positive().optional(),
    questions: z.array(quizQuestionSchema).min(1),
    lessons: z.array(idSchema).default([]),
    published,
  })
  .strict()

/* -------------------------------- resources ------------------------------- */

export const resourceTypeSchema = z.enum(['pdf', 'worksheet', 'slides', 'code', 'link', 'textbook', 'exam'])
export type ResourceType = z.infer<typeof resourceTypeSchema>

export const resourceSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    description: z.string().min(1),
    type: resourceTypeSchema,
    grade: gradeSchema.optional(),
    course: idSchema.optional(),
    module: moduleNumber.optional(),
    /** Local file under public/downloads/. */
    file: assetPath.optional(),
    url: httpsUrl.optional(),
    /** Optional label for the source, e.g. «سازمان پژوهش و برنامه‌ریزی آموزشی». */
    source: z.string().optional(),
    published,
  })
  .strict()
  .refine((r) => Boolean(r.file) !== Boolean(r.url), {
    message: 'دقیقاً یکی از file یا url باید نوشته شود',
    path: ['file'],
  })

/* -------------------------------- projects -------------------------------- */

export const projectSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    summary: z.string().min(1),
    grade: gradeSchema.optional(),
    course: idSchema.optional(),
    difficulty: difficultySchema,
    estimatedHours: z.number().positive(),
    objectives: z.array(z.string().min(1)).min(1),
    knowledge: z.array(z.string().min(1)).default([]),
    requirements: z.array(z.string().min(1)).min(1),
    steps: z.array(z.string().min(1)).min(1),
    deliverables: z.array(z.string().min(1)).min(1),
    criteria: z.array(z.string().min(1)).min(1),
    extensions: z.array(z.string().min(1)).default([]),
    published,
  })
  .strict()

/* ------------------------------ announcements ----------------------------- */

export const announcementSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    date: isoDate,
    pinned: z.boolean().default(false),
    grade: gradeSchema.optional(),
    published,
  })
  .strict()

/* --------------------------------- bundle --------------------------------- */

export type Site = z.infer<typeof siteSchema>
export type Teacher = z.infer<typeof teacherSchema>
export type GradeInfo = z.infer<typeof gradeInfoSchema>
export type Course = z.infer<typeof courseSchema> & { body: string }
export type Lesson = z.infer<typeof lessonSchema> & { body: string }
export type Video = z.infer<typeof videoSchema> & { body: string }
export type QuestionSet = z.infer<typeof questionSetSchema>
export type Exercise = z.infer<typeof exerciseSchema> & { body: string }
export type Quiz = z.infer<typeof quizSchema>
export type Resource = z.infer<typeof resourceSchema> & { sizeBytes?: number }
export type Project = z.infer<typeof projectSchema> & { body: string }
export type Announcement = z.infer<typeof announcementSchema> & { body: string }

export interface ContentBundle {
  site: Site
  teacher: Teacher
  grades: GradeInfo[]
  courses: Course[]
  lessons: Lesson[]
  videos: Video[]
  questionSets: QuestionSet[]
  exercises: Exercise[]
  quizzes: Quiz[]
  resources: Resource[]
  projects: Project[]
  announcements: Announcement[]
}
