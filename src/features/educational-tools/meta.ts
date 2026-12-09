import { Binary, Code2, HardDrive, Network, ToggleRight, type LucideIcon } from 'lucide-react'

export interface ToolMeta {
  id: string
  title: string
  description: string
  icon: LucideIcon
  keywords: string
  grade?: number
}

export const toolsMeta: ToolMeta[] = [
  {
    id: 'number-converter',
    title: 'مبدل مبناهای عددی',
    description: 'عدد را بین مبنای ۲، ۸، ۱۰ و ۱۶ تبدیل کن و روش حل را ببین.',
    icon: Binary,
    keywords: 'binary decimal octal hexadecimal دودویی دهدهی هشت‌هشتی شانزدهی تبدیل مبنا',
    grade: 10,
  },
  {
    id: 'subnet-calculator',
    title: 'ماشین‌حساب زیرشبکه IPv4',
    description: 'آدرس شبکه، آدرس پخش، ماسک و محدودهٔ میزبان‌ها را حساب کن.',
    icon: Network,
    keywords: 'ipv4 subnet cidr mask broadcast network ip آدرس شبکه ماسک زیرشبکه',
    grade: 12,
  },
  {
    id: 'logic-gates',
    title: 'شبیه‌ساز گیت‌های منطقی',
    description: 'ورودی‌ها را عوض کن و خروجی و جدول درستی گیت‌ها را ببین.',
    icon: ToggleRight,
    keywords: 'logic gate and or not xor nand nor truth table گیت منطقی جدول درستی',
    grade: 10,
  },
  {
    id: 'storage-converter',
    title: 'مبدل واحدهای ذخیره‌سازی',
    description: 'بیت، بایت، کیلوبایت، مگابایت، گیگابایت و واحدهای دودویی (KiB, MiB…) را تبدیل کن.',
    icon: HardDrive,
    keywords: 'bit byte kb mb gb tb kib mib gib tib storage حافظه ظرفیت بایت',
    grade: 10,
  },
  {
    id: 'html-playground',
    title: 'زمین‌بازی HTML و CSS',
    description: 'کد HTML و CSS بنویس و نتیجه را همان لحظه ببین.',
    icon: Code2,
    keywords: 'html css playground editor preview طراحی وب صفحه',
    grade: 11,
  },
]

export const getToolMeta = (id: string) => toolsMeta.find((t) => t.id === id)
