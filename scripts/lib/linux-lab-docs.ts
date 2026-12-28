// Generated documentation of the Linux lab: the tables always match the code (checked by tests/unit/linux-lab/docs.test.ts).
import { challenges } from '../../src/features/linux-lab/curriculum/challenges'
import { exams } from '../../src/features/linux-lab/curriculum/exams'
import { getLesson, lessons, lessonsOf } from '../../src/features/linux-lab/curriculum/lessons'
import { modules } from '../../src/features/linux-lab/curriculum/modules'
import { textbook } from '../../src/features/linux-lab/curriculum/textbook'
import { commands } from '../../src/features/linux-lab/engine/commands'

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ')
const code = (s: string) => `\`${cell(s)}\``
const row = (...cells: string[]) => `| ${cells.join(' | ')} |`
const NOTE = '<!-- این فایل خودکار ساخته می‌شود: npx tsx scripts/linux-lab-docs.ts -->'
const level = { beginner: 'مقدماتی', intermediate: 'متوسط', advanced: 'پیشرفته' }

export function commandsDoc(): string {
  const sorted = [...commands].sort((a, b) => a.name.localeCompare(b.name))
  return [
    NOTE, '', '# دستورهای آزمایشگاه لینوکس', '',
    `${commands.length} دستور شبیه‌سازی شده است. هر گزینه‌ای که در جدول نیست، پیاده‌سازی نشده و ترمینال هم همین را صریح می‌گوید؛ هیچ گزینه‌ای بی‌صدا نادیده گرفته نمی‌شود.`, '',
    'گزینهٔ `--help` برای همهٔ دستورهای غیرداخلی و `man` برای همهٔ دستورها کار می‌کند.', '',
    '## جدول سازگاری', '',
    row('دستور', 'کتاب', 'سطح', 'کار', 'گزینه‌های پشتیبانی‌شده', 'گزینه‌های واقعیِ پشتیبانی‌نشده'), row('---', '---', '---', '---', '---', '---'),
    ...sorted.map((c) => row(code(c.name), c.textbook ? '✓' : '', level[c.level], cell(c.fa.title), c.options?.map((o) => code(o.flags)).join('، ') || '—', c.unsupported ? [...c.unsupported].map((x) => code(`-${x}`)).join(' ') : '')),
    '', '## شرح گزینه‌ها', '',
    ...sorted.filter((c) => c.options?.length).flatMap((c) => [`### ${code(c.name)}`, '', `ساختار: ${c.usage.map(code).join('، ')}`, '', ...c.options!.map((o) => `- ${code(o.flags)}: ${o.fa}`), '']),
  ].join('\n').trimEnd() + '\n'
}

export function curriculumDoc(): string {
  return [
    NOTE, '', '# برنامهٔ درسی آزمایشگاه لینوکس', '',
    `${modules.length} فصل، ${lessons.length} درس، ${challenges.length} چالش و ${exams.length} آزمون. درس‌ها ترتیب پیشنهادی دارند ولی هیچ درسی قفل نیست.`, '',
    '## ۲۱ مورد کتاب درسی (هستهٔ اصلی)', '',
    row('#', 'دستور', 'کار', 'درس', 'چالش‌ها'), row('---', '---', '---', '---', '---'),
    ...textbook.map((t, i) => row(String(i + 1), code(t.command), cell(t.fa), `${getLesson(t.lessonId)!.titleFa} (${code(t.lessonId)})`, t.challengeIds.map(code).join('، '))),
    '', '## فصل‌ها', '',
    ...modules.flatMap((m) => [
      `### ${m.number}. ${m.titleFa}`, '', m.goalFa, '',
      row('درس', 'نوع', 'دقیقه', 'دستورها', 'تعداد تمرین'), row('---', '---', '---', '---', '---'),
      ...lessonsOf(m.id).map((l) => row(`${cell(l.titleFa)} (${code(l.id)})`, l.kind === 'core' ? 'کتاب' : 'تکمیلی', String(l.minutes), l.commands.map(code).join('، ') || '—', String(l.tasks.length))),
      '', `چالش‌ها: ${challenges.filter((c) => c.moduleId === m.id).map((c) => `${c.titleFa} (${code(c.id)}، ${level[c.difficulty]}، ${c.rewards.xp} امتیاز)`).join('؛ ') || '—'}`, '',
    ]),
    '## آزمون‌ها', '',
    ...exams.map((e) => `- **${e.titleFa}** (${code(e.id)}): ${e.core + e.extra} سؤال، ${e.minutes} دقیقه. ${e.descriptionFa}`),
  ].join('\n').trimEnd() + '\n'
}
