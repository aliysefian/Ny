import { routes } from '@/lib/routes'

export interface NavItem {
  label: string
  to: string
  end?: boolean
}

/** Shown in the desktop bar. Ordered by how often a student needs them. */
export const primaryNav: NavItem[] = [
  { label: 'خانه', to: routes.home(), end: true },
  { label: 'درس‌ها', to: routes.courses() },
  { label: 'ویدیوهای آموزشی', to: routes.videos() },
  { label: 'تمرین‌ها', to: routes.exercises() },
  { label: 'بانک سؤالات', to: routes.questions() },
  { label: 'ابزارهای آموزشی', to: routes.tools() },
]

/** Behind «بیشتر» on desktop; listed after the primary items on mobile. */
export const secondaryNav: NavItem[] = [
  { label: 'آزمون‌های خودسنجی', to: routes.quizzes() },
  { label: 'پروژه‌ها', to: routes.projects() },
  { label: 'منابع آموزشی', to: routes.resources() },
  { label: 'اطلاعیه‌ها', to: routes.announcements() },
  { label: 'یادگیری من', to: routes.myLearning() },
  { label: 'دربارهٔ معلم', to: routes.about() },
  { label: 'راهنمای استفاده', to: routes.help() },
]
