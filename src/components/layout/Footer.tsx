import { Link } from 'react-router'
import { site } from '@/content'
import { routes } from '@/lib/routes'
import { BrandMark } from '@/components/shared/Brand'

export function Footer() {
  return (
    <footer className="no-print mt-20 border-t border-line bg-primary-dark text-white">
      <div className="container-page grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <BrandMark className="size-9" />
            <p className="text-lg font-extrabold">{site.title}</p>
          </div>
          <p className="max-w-md text-sm leading-7 text-white/85">
            آموزش‌های رشتهٔ کامپیوتر برای هنرجویان هنرستان. این سایت ثبت‌نام و ورود ندارد و هیچ اطلاعات شخصی از تو نمی‌گیرد.
          </p>
        </div>
        <nav aria-label="پیوندهای پایین صفحه">
          <p className="mb-2 font-bold">بخش‌ها</p>
          <ul className="space-y-1 text-sm">
            {[
              ['درس‌ها', routes.courses()],
              ['آزمون‌های خودسنجی', routes.quizzes()],
              ['ابزارهای آموزشی', routes.tools()],
              ['پروژه‌ها', routes.projects()],
            ].map(([label, to]) => (
              <li key={to}>
                <Link to={to as string} className="inline-flex min-h-8 items-center text-white underline-offset-4 hover:text-white hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="text-sm leading-7 text-white/85">
          <p className="mb-2 font-bold text-white">خوب است بدانی</p>
          <p>پیشرفت یادگیری‌ات فقط در همین مرورگر ذخیره می‌شود و به دستگاه‌های دیگر منتقل نمی‌شود.</p>
          <p className="mt-2">ویدیوها از آپارات پخش می‌شوند و با زدن دکمهٔ پخش، از سرویس آپارات بارگذاری می‌شوند.</p>
        </div>
      </div>
    </footer>
  )
}
