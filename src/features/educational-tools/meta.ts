import { Binary, Code2, HardDrive, Network, SquareTerminal, ToggleRight, type LucideIcon } from 'lucide-react'

export interface ToolMeta {
  id: string
  title: string
  description: string
  icon: LucideIcon
  keywords: string
  grade?: number
  /** One or two sentences: what to type and what comes out. */
  howTo: string
  /** Ids of lessons this tool helps with (must exist in content/). */
  lessons: string[]
  /** app: a large tool that comes first on its page, with a compact header and the explanation below it. */
  layout?: 'app'
}

export const toolsMeta: ToolMeta[] = [
  {
    id: 'linux-lab',
    title: 'آزمایشگاه تعاملی لینوکس',
    description: 'دستورهای لینوکس را در یک ترمینال شبیه‌سازی‌شده یاد بگیر، تمرین کن و با چالش و آزمون خودت را بسنج.',
    icon: SquareTerminal,
    keywords: 'linux terminal bash shell ubuntu command ls cd mkdir nano sudo chmod لینوکس ترمینال پوسته دستور خط فرمان اوبونتو',
    howTo: 'از بخش «یادگیری» درس اول را باز کن، توضیح را بخوان و دستور را خودت در ترمینال بنویس. درست بودن کار خودکار بررسی می‌شود. در «تمرین آزاد» هر دستوری را بدون نگرانی امتحان کن؛ این رایانه مجازی است و پیشرفتت فقط در همین مرورگر ذخیره می‌شود.',
    lessons: [],
    layout: 'app',
  },
  {
    id: 'number-converter',
    title: 'مبدل مبناهای عددی',
    description: 'عدد را بین مبنای ۲، ۸، ۱۰ و ۱۶ تبدیل کن و روش حل را ببین.',
    icon: Binary,
    keywords: 'binary decimal octal hexadecimal دودویی دهدهی هشت‌هشتی شانزدهی تبدیل مبنا',
    grade: 10,
    howTo: 'مبنای عددی که داری را انتخاب کن و عدد را بنویس. نتیجه در هر چهار مبنا و روش حل قدم‌به‌قدم (تقسیم‌های متوالی) همان لحظه نمایش داده می‌شود.',
    lessons: ['binary-numbers', 'decimal-to-binary'],
  },
  {
    id: 'subnet-calculator',
    title: 'ماشین‌حساب زیرشبکه IPv4',
    description: 'آدرس شبکه، آدرس پخش، ماسک و محدودهٔ میزبان‌ها را حساب کن.',
    icon: Network,
    keywords: 'ipv4 subnet cidr mask broadcast network ip آدرس شبکه ماسک زیرشبکه',
    grade: 12,
    howTo: 'یک آدرس IPv4 با طول پیشوند (مثل 192.168.1.10/24) یا با ماسک بنویس. آدرس شبکه، آدرس پخش، محدودهٔ میزبان‌ها و روش حل با عملیات AND در مبنای ۲ را می‌بینی.',
    lessons: ['ipv4-subnet-basics'],
  },
  {
    id: 'logic-gates',
    title: 'شبیه‌ساز گیت‌های منطقی',
    description: 'ورودی‌ها را عوض کن و خروجی و جدول درستی گیت‌ها را ببین.',
    icon: ToggleRight,
    keywords: 'logic gate and or not xor nand nor truth table گیت منطقی جدول درستی',
    grade: 10,
    howTo: 'یک گیت را انتخاب کن و ورودی‌های A و B را روشن یا خاموش کن. خروجی، شکل گیت و سطر مربوط در جدول درستی همان لحظه عوض می‌شوند.',
    lessons: [],
  },
  {
    id: 'storage-converter',
    title: 'مبدل واحدهای ذخیره‌سازی',
    description: 'بیت، بایت، کیلوبایت، مگابایت، گیگابایت و واحدهای دودویی (KiB, MiB…) را تبدیل کن.',
    icon: HardDrive,
    keywords: 'bit byte kb mb gb tb kib mib gib tib storage حافظه ظرفیت بایت',
    grade: 10,
    howTo: 'مقدار و واحد را وارد کن تا برابر آن در همهٔ واحدهای دهدهی (KB, MB…) و دودویی (KiB, MiB…) نمایش داده شود.',
    lessons: [],
  },
  {
    id: 'html-playground',
    title: 'زمین‌بازی HTML و CSS',
    description: 'کد HTML و CSS بنویس و نتیجه را همان لحظه ببین.',
    icon: Code2,
    keywords: 'html css playground editor preview طراحی وب صفحه',
    grade: 11,
    howTo: 'کد HTML را در کادر اول و CSS را در کادر دوم بنویس؛ پیش‌نمایش خودکار به‌روز می‌شود. جاوااسکریپت و اینترنت در پیش‌نمایش بسته است تا امن بماند.',
    lessons: ['html-page-structure', 'css-basics'],
  },
]

export const getToolMeta = (id: string) => toolsMeta.find((t) => t.id === id)
