import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/shared/PageHeader'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function NotFoundPage({ what = 'صفحه' }: { what?: string }) {
  usePageMeta('پیدا نشد', undefined, { noindex: true })
  return (
    <>
      <PageHeader title={`${what} پیدا نشد`} description="شاید نشانی را اشتباه وارد کرده‌ای یا این مطلب جابه‌جا شده است." />
      <div className="container-page py-10">
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to={routes.home()}>بازگشت به صفحهٔ اصلی</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to={routes.courses()}>دیدن درس‌ها</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
