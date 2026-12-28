import type { Step } from '../engine/driver'
import type { Machine } from '../engine/machine'
import { evaluate } from './validator'
import type { EnvironmentSpec, FileSpec, Objective } from './types'

/** Seeded generator (mulberry32): the same seed always builds the same paper, so an attempt survives a page reload. */
export function random(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!,
    shuffle: <T>(list: readonly T[]): T[] => {
      const out = [...list]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[out[i], out[j]] = [out[j]!, out[i]!]
      }
      return out
    },
  }
}
type Random = ReturnType<typeof random>

export interface ExamTask {
  id: string
  titleFa: string
  textFa: string
  points: number
  objectives: Objective[]
  hintFa: string
  /** Shown in the results only. */
  answerFa: string
  solution: Step[]
}
interface Template {
  id: string
  core: boolean
  /** Every task works in its own area, so tasks can be solved in any order. */
  build: (r: Random) => Omit<ExamTask, 'id'> & { files?: Record<string, string | FileSpec>; dirs?: string[] }
}

const H = '/home/student'
const PEOPLE = ['Ali', 'Sara', 'Reza', 'Mina', 'Hassan', 'Zahra', 'Amir', 'Niloofar', 'Kian', 'Parisa']
const MAJORS = ['Network', 'Programming', 'Design']

const templates: Template[] = [
  {
    id: 'location', core: true,
    build: (r) => {
      const [a, b] = r.shuffle(['north', 'south', 'east', 'west']) as [string, string]
      return {
        titleFa: 'حرکت در پوشه‌ها', points: 10, dirs: [`city/${a}/${b}/station`],
        textFa: `وارد پوشهٔ city/${a}/${b}/station (در پوشهٔ خانه) شو و مسیر جاری را چاپ کن.`,
        objectives: [{ type: 'command_executed', command: 'pwd', cwd: `${H}/city/${a}/${b}/station`, textFa: 'مسیر جاری در پوشهٔ مقصد چاپ شود' }],
        hintFa: 'cd برای رفتن و یک دستور سه‌حرفی برای چاپ مسیر.', answerFa: `cd ~/city/${a}/${b}/station و سپس pwd`,
        solution: [`cd ~/city/${a}/${b}/station`, 'pwd'],
      }
    },
  },
  {
    id: 'structure', core: true,
    build: (r) => {
      const root = r.pick(['library', 'workshop', 'office'])
      const [x, y, z] = r.shuffle(['books', 'tools', 'plans', 'photos', 'forms']) as [string, string, string]
      return {
        titleFa: 'ساخت ساختار پوشه', points: 12,
        textFa: `در پوشهٔ خانه، پوشهٔ ${root} را با سه زیرپوشهٔ ${x}، ${y} و ${z} بساز.`,
        objectives: [x, y, z].map((d) => ({ type: 'directory_exists', path: `${H}/${root}/${d}`, textFa: `پوشهٔ ${root}/${d}` })),
        hintFa: 'mkdir چند نام را با هم می‌پذیرد.', answerFa: `mkdir -p ${root}/${x} ${root}/${y} ${root}/${z}`,
        solution: [`cd ~`, `mkdir -p ${root}/{${x},${y},${z}}`],
      }
    },
  },
  {
    id: 'write-file', core: true,
    build: (r) => {
      const room = r.int(10, 99)
      const text = `Room ${room} is ready`
      return {
        titleFa: 'نوشتن فایل با نانو', points: 12,
        textFa: `با نانو فایل room.txt را در پوشهٔ خانه بساز و فقط این خط را در آن بنویس: ${text}`,
        objectives: [
          { type: 'command_executed', command: 'nano', textFa: 'از نانو استفاده شود' },
          { type: 'file_content_matches', path: `${H}/room.txt`, equals: text, textFa: 'متن فایل درست باشد' },
        ],
        hintFa: 'ذخیره با Ctrl+O و خروج با Ctrl+X.', answerFa: 'nano room.txt، نوشتن متن، Ctrl+O، Enter، Ctrl+X',
        solution: [{ run: 'nano ~/room.txt', answers: [{ text: `${text}\n` }] }],
      }
    },
  },
  {
    id: 'hidden', core: true,
    build: (r) => {
      const code = r.int(1000, 9999)
      const name = r.pick(['.key', '.vault', '.token'])
      return {
        titleFa: 'فایل مخفی', points: 12, files: { [`safe/${name}`]: `code ${code}\n`, 'safe/readme.txt': 'nothing here\n' },
        textFa: 'در پوشهٔ safe یک فایل مخفی هست. محتوای آن را روی صفحه نمایش بده.',
        objectives: [{ type: 'output_matches', pattern: `^code ${code}$`, textFa: 'محتوای فایل مخفی نمایش داده شود' }],
        hintFa: 'گزینهٔ all برای ls.', answerFa: `ls -a safe و سپس cat safe/${name}`,
        solution: ['ls -a ~/safe', `cat ~/safe/${name}`],
      }
    },
  },
  {
    id: 'admin', core: true,
    build: () => ({
      titleFa: 'کاربر ریشه', points: 14,
      textFa: 'برای root یک رمز فرضی تعیین کن، با su به root برو، هویتت را با whoami بررسی کن و به student برگرد. (رمز فرضی خودت: student)',
      objectives: [
        { type: 'user_exists', user: 'root', password: true, textFa: 'root رمز داشته باشد' },
        { type: 'command_executed', command: 'whoami', user: 'root', textFa: 'whoami با کاربر root اجرا شود' },
        { type: 'session_exited', textFa: 'از نشست root خارج شوی' },
      ],
      hintFa: 'چهار دستور: تعیین رمز، رفتن، بررسی، برگشتن.', answerFa: 'sudo passwd root ، su root ، whoami ، exit',
      solution: [{ run: 'sudo -k', answers: [] }, { run: 'sudo passwd root', answers: ['student', 'x1', 'x1'] }, { run: 'su root', answers: ['x1'] }, 'whoami', 'exit'],
    }),
  },
  {
    id: 'manual', core: true,
    build: (r) => {
      const [option, wish] = r.pick([['r', 'ترتیب را برعکس می‌کند (reverse)'], ['t', 'بر اساس زمان مرتب می‌کند (time)'], ['R', 'زیرپوشه‌ها را هم فهرست می‌کند (recursive)']] as const)
      return {
        titleFa: 'استفاده از راهنما', points: 10,
        textFa: `در راهنمای ls گزینه‌ای را پیدا کن که ${wish} و ls را با همان گزینه اجرا کن.`,
        objectives: [
          { type: 'command_executed', command: ['ls', 'man'], args: '--help|^(man )?ls$', textFa: 'راهنمای ls خوانده شود' },
          { type: 'command_executed', command: 'ls', options: [option], textFa: 'ls با گزینهٔ درست اجرا شود' },
        ],
        hintFa: 'ls --help یا man ls.', answerFa: `ls --help و سپس ls -${option}`,
        solution: ['ls --help', `ls -${option}`],
      }
    },
  },
  {
    id: 'history', core: true,
    build: () => ({
      titleFa: 'تاریخچه و صفحه', points: 8,
      textFa: 'تاریخچهٔ دستورها را پاک کن و سپس صفحهٔ ترمینال را خالی کن.',
      objectives: [
        { type: 'command_executed', command: 'history', options: ['c'], textFa: 'تاریخچه پاک شود' },
        { type: 'command_executed', command: 'clear', textFa: 'صفحه خالی شود' },
      ],
      hintFa: 'دو دستور جدا؛ یکی گزینهٔ -c دارد.', answerFa: 'history -c و سپس clear',
      solution: ['history -c', 'clear'],
    }),
  },
  {
    id: 'identity', core: true,
    build: () => ({
      titleFa: 'کاربر و سیستم', points: 8,
      textFa: 'نام کاربر فعلی (student) را چاپ کن و سپس فهرست کاربران واردشده به سیستم را ببین.',
      objectives: [
        { type: 'command_executed', command: ['whoami', 'id'], user: 'student', textFa: 'نام کاربر فعلی نمایش داده شود' },
        { type: 'command_executed', command: 'who', textFa: 'کاربران واردشده فهرست شوند' },
      ],
      hintFa: 'هر دو دستور با who شروع می‌شوند.', answerFa: 'whoami و سپس who',
      solution: ['whoami', 'who'],
    }),
  },
  {
    id: 'copy-move', core: false,
    build: (r) => {
      const n = r.int(1, 9)
      return {
        titleFa: 'کپی و جابه‌جایی', points: 12, files: { [`parcel/letter${n}.txt`]: `letter ${n}\n`, [`parcel/bill${n}.txt`]: `bill ${n}\n` }, dirs: ['mailbox'],
        textFa: `فایل parcel/letter${n}.txt را به پوشهٔ mailbox «جابه‌جا» و فایل parcel/bill${n}.txt را به mailbox «کپی» کن.`,
        objectives: [
          { type: 'file_exists', path: `${H}/mailbox/letter${n}.txt`, textFa: 'نامه در mailbox باشد' },
          { type: 'file_not_exists', path: `${H}/parcel/letter${n}.txt`, textFa: 'نامه در parcel نباشد' },
          { type: 'files_equal', path: `${H}/mailbox/bill${n}.txt`, other: `${H}/parcel/bill${n}.txt`, textFa: 'قبض در هر دو پوشه باشد' },
        ],
        hintFa: 'یکی mv و دیگری cp.', answerFa: `mv parcel/letter${n}.txt mailbox/ و سپس cp parcel/bill${n}.txt mailbox/`,
        solution: [`mv ~/parcel/letter${n}.txt ~/mailbox/`, `cp ~/parcel/bill${n}.txt ~/mailbox/`],
      }
    },
  },
  {
    id: 'cleanup', core: false,
    build: (r) => {
      const ext = r.pick(['bak', 'tmp', 'old'])
      return {
        titleFa: 'حذف انتخابی', points: 12, files: { [`desk/a.${ext}`]: 'x\n', [`desk/b.${ext}`]: 'x\n', 'desk/keep.txt': 'keep\n' },
        textFa: `در پوشهٔ desk همهٔ فایل‌های با پسوند .${ext} را حذف کن؛ keep.txt بماند.`,
        objectives: [
          { type: 'file_not_exists', path: `${H}/desk/a.${ext}`, textFa: `a.${ext} حذف شود` },
          { type: 'file_not_exists', path: `${H}/desk/b.${ext}`, textFa: `b.${ext} حذف شود` },
          { type: 'file_exists', path: `${H}/desk/keep.txt`, textFa: 'keep.txt بماند', keep: true },
        ],
        hintFa: 'نویسهٔ جانشین * و اول با ls امتحان کن.', answerFa: `rm desk/*.${ext}`,
        solution: [`rm ~/desk/*.${ext}`],
      }
    },
  },
  {
    id: 'permissions', core: false,
    build: (r) => {
      const [mode, text] = r.pick([[0o600, 'فقط مالک بخواند و بنویسد؛ بقیه هیچ دسترسی نداشته باشند'], [0o640, 'مالک بخواند و بنویسد، گروه فقط بخواند و دیگران هیچ دسترسی نداشته باشند'], [0o755, 'مالک همهٔ اجازه‌ها و گروه و دیگران اجازهٔ خواندن و اجرا داشته باشند']] as const)
      return {
        titleFa: 'سطح دسترسی', points: 14, files: { 'vault/data.txt': 'data\n' },
        textFa: `دسترسی فایل vault/data.txt را طوری تنظیم کن که ${text}.`,
        objectives: [{ type: 'permissions_match', path: `${H}/vault/data.txt`, mode, textFa: `دسترسی برابر ${mode.toString(8)} باشد` }],
        hintFa: 'خواندن ۴، نوشتن ۲، اجرا ۱.', answerFa: `chmod ${mode.toString(8)} vault/data.txt`,
        solution: [`chmod ${mode.toString(8)} ~/vault/data.txt`],
      }
    },
  },
  {
    id: 'search', core: false,
    build: (r) => {
      const major = r.pick(MAJORS)
      const rows = r.shuffle(PEOPLE).map((p, i) => `${p},${i < 3 ? major : r.pick(MAJORS)},${r.int(10, 20)}`)
      const lines = r.shuffle(rows)
      const count = lines.filter((l) => l.includes(major)).length
      return {
        titleFa: 'جست‌وجو و شمارش', points: 14, files: { 'class/list.csv': `${lines.join('\n')}\n` },
        textFa: `در فایل class/list.csv تعداد هنرجویان ${major} را پیدا کن و فقط عدد را در class/answer.txt بنویس.`,
        objectives: [{ type: 'file_content_matches', path: `${H}/class/answer.txt`, pattern: `^\\s*${count}\\s*$`, textFa: 'عدد درست در answer.txt باشد' }],
        hintFa: 'grep با گزینهٔ شمارش و علامت >.', answerFa: `grep -c ${major} class/list.csv > class/answer.txt`,
        solution: [`grep -c ${major} ~/class/list.csv > ~/class/answer.txt`],
      }
    },
  },
  {
    id: 'lost-file', core: false,
    build: (r) => {
      const n = r.int(100, 999)
      const deep = r.pick(['a/b/c', 'x/y', 'one/two/three/four'])
      return {
        titleFa: 'پیدا کردن فایل', points: 12, files: { [`maze/${deep}/item${n}.txt`]: `item ${n}\n`, 'maze/z/other.txt': 'x\n' },
        textFa: `فایل item${n}.txt جایی در پوشهٔ maze است. آن را به پوشهٔ خانه منتقل کن.`,
        objectives: [
          { type: 'file_exists', path: `${H}/item${n}.txt`, textFa: 'فایل در پوشهٔ خانه باشد' },
          { type: 'file_not_exists', path: `${H}/maze/${deep}/item${n}.txt`, textFa: 'فایل از جای قبلی منتقل شده باشد' },
        ],
        hintFa: 'find با شرط نام.', answerFa: `find maze -name item${n}.txt و سپس mv maze/${deep}/item${n}.txt ~`,
        solution: [`find ~/maze -name item${n}.txt`, `mv ~/maze/${deep}/item${n}.txt ~`],
      }
    },
  },
  {
    id: 'pipeline', core: false,
    build: (r) => {
      const names = r.shuffle(PEOPLE).slice(0, 5)
      const list = r.shuffle([...names, names[0]!, names[1]!, names[1]!])
      return {
        titleFa: 'مرتب‌سازی و حذف تکراری', points: 14, files: { 'party/guests.txt': `${list.join('\n')}\n` },
        textFa: 'فهرست party/guests.txt تکراری دارد. نسخهٔ مرتب و بدون تکرار را در party/final.txt بنویس.',
        objectives: [{ type: 'file_content_matches', path: `${H}/party/final.txt`, equals: [...names].sort().join('\n'), textFa: 'فهرست مرتب و یکتا در final.txt باشد' }],
        hintFa: 'اول sort و بعد uniq.', answerFa: 'sort party/guests.txt | uniq > party/final.txt',
        solution: ['sort ~/party/guests.txt | uniq > ~/party/final.txt'],
      }
    },
  },
  {
    id: 'new-user', core: false,
    build: (r) => {
      const name = r.pick(['navid', 'laleh', 'omid', 'taraneh'])
      return {
        titleFa: 'ساخت کاربر', points: 12,
        textFa: `کاربری به نام ${name} با پوشهٔ خانه بساز. (رمز فرضی خودت: student)`,
        objectives: [{ type: 'user_exists', user: name, home: true, textFa: `کاربر ${name} با پوشهٔ خانه` }],
        hintFa: 'sudo و گزینهٔ -m.', answerFa: `sudo useradd -m ${name}`,
        solution: [{ run: 'sudo -k', answers: [] }, { run: `sudo useradd -m ${name}`, answers: ['student'] }],
      }
    },
  },
  {
    id: 'ping', core: false,
    build: (r) => {
      const host = r.pick(['server.lab', 'gateway.lab', 'school.example'])
      const n = r.int(2, 4)
      return {
        titleFa: 'بررسی شبکه', points: 10,
        textFa: `با دقیقاً ${n} پیام بررسی کن که ${host} پاسخ می‌دهد.`,
        objectives: [{ type: 'output_matches', command: 'ping', pattern: `${host.replace('.', '\\.')} ping statistics ---\\n${n} packets transmitted, ${n} received`, textFa: `${n} پیام فرستاده و پاسخ گرفته شود` }],
        hintFa: 'گزینهٔ تعداد (count).', answerFa: `ping -c ${n} ${host}`,
        solution: [`ping -c ${n} ${host}`],
      }
    },
  },
]

export interface ExamDefinition {
  id: string
  titleFa: string
  descriptionFa: string
  minutes: number
  core: number
  extra: number
}
export const exams: ExamDefinition[] = [
  { id: 'core', titleFa: 'آزمون دستورهای کتاب', descriptionFa: 'فقط دستورهای اصلی کتاب درسی: مسیر، پوشه، نانو، راهنما، تاریخچه و کاربر ریشه.', minutes: 20, core: 7, extra: 0 },
  { id: 'full', titleFa: 'آزمون نهایی مهارت‌ها', descriptionFa: 'ترکیب دستورهای کتاب و تکمیلی: فایل‌ها، دسترسی، جست‌وجو، خط لوله، کاربر و شبکه.', minutes: 35, core: 4, extra: 6 },
]
export const getExam = (id: string | null | undefined) => exams.find((e) => e.id === id)

export interface ExamPaper {
  tasks: ExamTask[]
  environment: EnvironmentSpec
}
/** Builds the randomised paper of an exam. Pure: depends only on the definition and the seed. */
export function buildPaper(exam: ExamDefinition, seed: number): ExamPaper {
  const r = random(seed)
  const chosen = [...r.shuffle(templates.filter((t) => t.core)).slice(0, exam.core), ...r.shuffle(templates.filter((t) => !t.core)).slice(0, exam.extra)]
  const environment: EnvironmentSpec = { files: {}, dirs: [] }
  const tasks = chosen.map(({ id, build }) => {
    const { files, dirs, ...task } = build(r)
    Object.assign(environment.files!, files)
    environment.dirs!.push(...(dirs ?? []))
    return { id, ...task }
  })
  return { tasks, environment }
}

export interface TaskResult {
  id: string
  titleFa: string
  points: number
  earned: number
  met: boolean[]
}
export interface ExamResult {
  score: number
  total: number
  percent: number
  tasks: TaskResult[]
}
/** Scores the final computer. Partial credit per objective; a broken "must stay" condition halves the task. */
export function gradeExam(paper: ExamPaper, m: Machine): ExamResult {
  const tasks = paper.tasks.map((t) => {
    const { met } = evaluate(t.objectives, m)
    const open = t.objectives.map((o, i) => ({ keep: o.keep ?? false, met: met[i]! }))
    const goals = open.filter((o) => !o.keep)
    const share = goals.filter((o) => o.met).length / goals.length
    const intact = open.every((o) => !o.keep || o.met)
    return { id: t.id, titleFa: t.titleFa, points: t.points, earned: Math.round(t.points * share * (intact ? 1 : 0.5)), met }
  })
  const total = tasks.reduce((s, t) => s + t.points, 0)
  const score = tasks.reduce((s, t) => s + t.earned, 0)
  return { score, total, percent: Math.round((score / total) * 100), tasks }
}
