import { routes } from '@/lib/routes'

export interface NavItem {
  label: string
  to: string
  end?: boolean
}

export const primaryNav: NavItem[] = [
  { label: 'خانه', to: routes.home(), end: true },
  { label: 'درس‌ها', to: routes.courses() },
  { label: 'ویدیوها', to: routes.videos() },
  { label: 'بانک سؤالات', to: routes.questions() },
  { label: 'تمرین‌ها', to: routes.exercises() },
  { label: 'منابع آموزشی', to: routes.resources() },
]

export const secondaryNav: NavItem[] = [
  { label: 'آزمون‌های خودسنجی', to: routes.quizzes() },
  { label: 'پروژه‌ها', to: routes.projects() },
  { label: 'ابزارهای آموزشی', to: routes.tools() },
  { label: 'اطلاعیه‌ها', to: routes.announcements() },
  { label: 'یادگیری من', to: routes.myLearning() },
  { label: 'دربارهٔ ناهید یوسفیان', to: routes.about() },
]
