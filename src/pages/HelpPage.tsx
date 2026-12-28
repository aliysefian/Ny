import { BookOpen, ClipboardCheck, FileQuestion, Keyboard, ListChecks, Moon, PlayCircle, Search, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/shared/PageHeader'
import { routes } from '@/lib/routes'
import { usePageMeta } from '@/hooks/usePageMeta'
import type { LucideIcon } from 'lucide-react'

function Step({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4 border-t border-line py-5 first:border-t-0">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
        <Icon aria-hidden className="size-6" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <h2 className="text-lg font-extrabold">{title}</h2>
        <div className="mt-1 space-y-2 leading-8 text-muted">{children}</div>
      </div>
    </li>
  )
}

/** A short, honest walkthrough of how the site works. Nothing here needs an account. */
export default function HelpPage() {
  usePageMeta('راهنمای استفاده', 'چطور از درس‌ها، ویدیوها، تمرین‌ها، بانک سؤالات و ابزارها استفاده کنیم')
  return (
    <>
      <PageHeader
        title="راهنمای استفاده از سایت"
        description="این سایت ثبت‌نام و ورود ندارد. از هر جا که می‌خواهی شروع کن؛ پیشرفتت روی همین مرورگر ذخیره می‌شود."
        crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'راهنمای استفاده' }]}
      />
      <div className="container-page py-10">
        <ol className="prose-width">
          <Step icon={BookOpen} title="۱. درس‌ها را به ترتیب بخوان">
            <p>
              مسیر یادگیری این شکلی است: <strong>پایه ← درس ← پودمان ← درس‌نامه</strong>. از <Link to={routes.courses()}>درس‌ها</Link> پایهٔ خودت را انتخاب کن.
              در هر درس‌نامه، فهرست پودمان‌ها کنار صفحه است و پایین هر درس دکمهٔ «درس بعدی» را می‌بینی.
            </p>
            <p>وقتی درسی را خواندی، دکمهٔ «این درس را خواندم» را بزن تا در پیشرفتت ثبت شود.</p>
          </Step>
          <Step icon={PlayCircle} title="۲. ویدیوها">
            <p>
              ویدیوها از آپارات پخش می‌شوند و فقط وقتی دکمهٔ پخش را بزنی بارگذاری می‌شوند. اگر آپارات باز نشد، پیوند «مشاهده در آپارات» زیر هر ویدیو هست.
              دیده‌شدن ویدیو را خودت با دکمهٔ «این ویدیو را دیدم» علامت می‌زنی.
            </p>
          </Step>
          <Step icon={ListChecks} title="۳. تمرین‌های عملی">
            <p>
              هر <Link to={routes.exercises()}>تمرین</Link> مرحله‌به‌مرحله است؛ هر مرحله را که انجام دادی تیک بزن. راهنما و پاسخ نمونه پنهان‌اند تا اول خودت تلاش کنی.
            </p>
          </Step>
          <Step icon={ClipboardCheck} title="۴. آزمون‌های خودسنجی">
            <p>
              در <Link to={routes.quizzes()}>آزمون‌ها</Link> دو حالت داری: <strong>تمرینی</strong> که بعد از هر سؤال جواب و توضیح را نشان می‌دهد، و <strong>آزمونی</strong> که
              نتیجه را آخر کار می‌گوید. این آزمون‌ها برای یادگیری‌اند، نه امتحان رسمی.
            </p>
          </Step>
          <Step icon={FileQuestion} title="۵. بانک سؤالات امتحانی">
            <p>
              در <Link to={routes.questions()}>بانک سؤالات</Link> با فیلتر پایه، درس، پودمان و نوبت امتحانی سؤال‌ها را پیدا کن. هر مجموعه را می‌توانی با پاسخ یا بدون پاسخ چاپ کنی.
            </p>
          </Step>
          <Step icon={Wrench} title="۶. ابزارهای آموزشی">
            <p>
              <Link to={routes.tools()}>ابزارها</Link> (آزمایشگاه لینوکس، مبدل مبنا، ماشین‌حساب زیرشبکه، گیت‌های منطقی و…) همه روی همین دستگاه کار می‌کنند و روش حل را هم نشان می‌دهند.
            </p>
          </Step>
          <Step icon={Search} title="۷. جست‌وجو">
            <p>
              دکمهٔ جست‌وجو در بالای صفحه یا کلید <kbd className="ltr rounded-xs border border-line px-1.5 text-sm">Ctrl + K</kbd>. فارسی و انگلیسی هر دو کار می‌کند؛ مثلاً «مبنای دودویی» یا «subnet».
            </p>
          </Step>
          <Step icon={Moon} title="۸. حالت روشن و تاریک">
            <p>دکمهٔ کنار جست‌وجو بین حالت روشن، تاریک و «مطابق سیستم» می‌چرخد. انتخابت روی همین مرورگر می‌ماند.</p>
          </Step>
          <Step icon={Keyboard} title="۹. پیشرفت یادگیری و حریم خصوصی">
            <p>
              پیشرفت یادگیری شما فقط در همین مرورگر ذخیره می‌شود و نیازی به ثبت‌نام نیست. سایت هیچ اطلاعات شخصی نمی‌گیرد و چیزی به سروری ارسال نمی‌کند.
              در <Link to={routes.myLearning()}>یادگیری من</Link> می‌توانی پیشرفتت را در یک فایل ذخیره کنی، روی دستگاه دیگری برگردانی یا همه را پاک کنی.
            </p>
          </Step>
        </ol>
      </div>
    </>
  )
}
