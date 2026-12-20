import { ExternalLink, Mail, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Markdown } from '@/components/shared/Markdown'
import { site, teacher } from '@/content'
import { routes } from '@/lib/routes'
import { asset } from '@/lib/utils'
import { usePageMeta } from '@/hooks/usePageMeta'
import { clip } from '@/lib/seo'
import { plainText } from '@/lib/text'

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-5">
      <h2 className="mb-2 text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  )
}

/** Optional sections render only when the teacher has filled them in content/teacher.yaml. */
export default function AboutPage() {
  usePageMeta(`دربارهٔ ${teacher.name}`, teacher.introduction ? clip(plainText(teacher.introduction)) : undefined)
  const hasContact = teacher.contact.email || teacher.contact.phone || teacher.contact.note
  return (
    <>
      <PageHeader title={`دربارهٔ ${teacher.name}`} description={`وب‌سایت «${site.title}»`} crumbs={[{ label: 'خانه', to: routes.home() }, { label: 'دربارهٔ من' }]} />
      <div className="container-page py-10">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="max-w-3xl space-y-8">
            {teacher.introduction && <Block title="معرفی"><Markdown>{teacher.introduction}</Markdown></Block>}
            {teacher.philosophy && <Block title="نگاه آموزشی"><Markdown>{teacher.philosophy}</Markdown></Block>}
            {teacher.subjects.length > 0 && (
              <Block title="درس‌هایی که تدریس می‌کنم">
                <ul className="list-disc space-y-1 ps-6 marker:text-primary">{teacher.subjects.map((s) => <li key={s}>{s}</li>)}</ul>
              </Block>
            )}
            {teacher.experience && <Block title="سابقهٔ تدریس"><Markdown>{teacher.experience}</Markdown></Block>}
            {teacher.interests.length > 0 && (
              <Block title="علاقه‌مندی‌های آموزشی">
                <ul className="list-disc space-y-1 ps-6 marker:text-primary">{teacher.interests.map((s) => <li key={s}>{s}</li>)}</ul>
              </Block>
            )}
            <Block title="دربارهٔ این وب‌سایت">
              <div className="space-y-3 leading-9">
                <p>این سایت برای کمک به یادگیری هنرجویان رشتهٔ کامپیوتر ساخته شده است: درس‌نامه، تمرین، نمونه سؤال، آزمون‌های خودسنجی و چند ابزار کاربردی.</p>
                <p><strong>حریم خصوصی:</strong> سایت ثبت‌نام ندارد و نام، شماره یا ایمیل نمی‌گیرد. پیشرفت یادگیری فقط در مرورگر خودت ذخیره می‌شود و برای هیچ سروری ارسال نمی‌شود.</p>
                <p><strong>ویدیوها:</strong> ویدیوها از آپارات پخش می‌شوند و فقط وقتی دکمهٔ پخش را بزنی از آپارات بارگذاری می‌شوند.</p>
                <p><strong>آزمون‌ها:</strong> آزمون‌های سایت برای تمرین هستند و جای امتحان رسمی را نمی‌گیرند.</p>
              </div>
            </Block>
          </div>
          {(teacher.photo || hasContact || teacher.aparatChannel || teacher.social.length > 0) && (
            <aside className="space-y-6" aria-label="اطلاعات تماس">
              {teacher.photo && <img src={asset(teacher.photo)} alt={teacher.photoAlt ?? teacher.name} className="w-full rounded-md border border-line" loading="lazy" />}
              {hasContact && (
                <div>
                  <h2 className="mb-2 font-extrabold">راه ارتباطی</h2>
                  <ul className="space-y-1.5">
                    {teacher.contact.email && <li className="flex items-center gap-2"><Mail aria-hidden className="size-5 text-primary" /><a href={`mailto:${teacher.contact.email}`} className="ltr">{teacher.contact.email}</a></li>}
                    {teacher.contact.phone && <li className="flex items-center gap-2"><Phone aria-hidden className="size-5 text-primary" /><bdi>{teacher.contact.phone}</bdi></li>}
                    {teacher.contact.note && <li>{teacher.contact.note}</li>}
                  </ul>
                </div>
              )}
              {(teacher.aparatChannel || teacher.social.length > 0) && (
                <div>
                  <h2 className="mb-2 font-extrabold">پیوندها</h2>
                  <ul className="space-y-1.5">
                    {teacher.aparatChannel && <li><a href={teacher.aparatChannel} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">کانال آپارات<ExternalLink aria-hidden className="size-4" /></a></li>}
                    {teacher.social.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">{s.label}<ExternalLink aria-hidden className="size-4" /></a></li>)}
                  </ul>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </>
  )
}
