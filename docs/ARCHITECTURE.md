# معماری فنی

## تصویر کلی
```
content/ (Markdown + YAML)  ──►  scripts/lib/content-loader.ts  ──►  virtual:content (JSON)  ──►  React (src/)
        ▲ معلم می‌نویسد              اعتبارسنجی Zod + ارجاع‌ها + فایل‌ها        هنگام build ساخته می‌شود
```
هیچ سروری وجود ندارد. «داده‌ها» در زمان build داخل بسته قرار می‌گیرند و همه‌چیز در مرورگر اجرا می‌شود.

## ساختار پوشه‌ها
```
content/        محتوای آموزشی (تنها جایی که معلم ویرایش می‌کند)
public/         فونت‌ها، تصاویر، downloads/ (فایل‌های ثابت)
scripts/        خط لولهٔ محتوا، افزونهٔ Vite، اعتبارسنجی، مولد محتوا، prerender، سرور آزمون
src/
  app/          مسیریابی (AppRoutes، صفحه‌ها lazy) و فهرست همهٔ نشانی‌های سایت (site-routes.ts)
  components/   ui/ (primitiveهای سبک shadcn)، layout/، shared/، educational/
  features/     courses, videos, questions, quizzes, search, learning-progress, educational-tools,
                linux-lab (شبیه‌ساز لینوکس؛ docs/linux-lab/ARCHITECTURE.md)
  pages/        یک فایل برای هر مسیر
  lib/          persian.ts, aparat.ts, labels.ts, routes.ts, utils.ts, text.ts
  schemas/      content.ts (Zod، مشترک بین build و اپ)
tests/          unit/ (Vitest)، e2e/ (Playwright)، fixtures/
docs/
```

## خط لولهٔ محتوا
1. `content-loader.ts` همهٔ فایل‌ها را می‌خواند؛ هر فایل را با اسکیمای Zod (حالت `strict`، یعنی کلید اضافه/غلط املایی خطاست) اعتبارسنجی می‌کند.
2. بررسی‌های بین‌فایلی: شناسهٔ تکراری، پایه نامعتبر، ارجاع به درس/پودمان/ویدیو/تمرین/منبع ناموجود، نشانی آپارات نامعتبر، وجود فایل‌های محلی در `public/`، نشانی غیر-https، هم‌خوانی پایه با پوشه.
3. خروجی: افزونهٔ `vite-plugin-content.ts` آن را به‌صورت `import content from 'virtual:content'` عرضه می‌کند. خطای محتوا = build شکست می‌خورد.
4. موارد `published: false` در بسته نمی‌آیند ولی اعتبارسنجی می‌شوند.
5. هنگام `pnpm dev` با تغییر فایل‌های `content/` صفحه خودکار بازخوانی می‌شود.

## مسیریابی
`BrowserRouter` با نشانی‌های واقعی (`/courses/10/...`). هاست‌های ایستا (آروان، S3، GitHub Pages) نمی‌توانند نشانی‌های ناشناس را به `index.html` بازنویسی کنند؛ برای همین هنگام build برای **هر مسیر یک فایل** `<مسیر>/index.html` ساخته می‌شود (بخش SEO). مسیر پایه از `BASE_PATH` می‌آید (پیش‌فرض `/`؛ برای GitHub Pages مثلاً `/Ny/`) و به‌عنوان `basename` به روتر داده می‌شود. لینک‌های قدیمی `/#/courses/...` با یک اسکریپت کوچک در `index.html` به نشانی تمیز هدایت می‌شوند.
فیلترها در query همان مسیر (`?grade=10&type=mcq`) نگه داشته می‌شوند. هر صفحه lazy بارگذاری می‌شود.

## داده‌های هنرجو
`features/learning-progress`: یک store کوچک با `useSyncExternalStore` روی LocalStorage، کلید `ny-portal:learning`، نسخهٔ اسکیما `1`.
- ورودی (LocalStorage و فایل import) با `zod/mini` اعتبارسنجی می‌شود؛ داده خراب → شروع از صفر + پیام؛ LocalStorage مسدود → کار در حافظه + هشدار.
- خروجی/ورودی JSON فقط روی دستگاه کاربر.
- هیچ داده‌ای به جایی ارسال نمی‌شود.

## جست‌وجو
Fuse.js، ساخته‌شده در اولین باز شدن جست‌وجو (chunk جدا). متن‌ها با `normalizePersian` (یکسان‌سازی ی/ک/ه/ا، ارقام فارسی/عربی، حذف اعراب و کشیده، نیم‌فاصله → فاصله) نرمال می‌شوند. چند واژه = AND؛ خطای تایپی با `threshold: 0.32`.

## آپارات
فقط قالب رسمی `https://www.aparat.com/video/video/embed/videohash/<hash>/vt/frame`. در فهرست‌ها هیچ iframe نیست؛ پخش‌کننده با کلیک بارگذاری می‌شود (کاهش درخواست‌های شخص‌ثالث). بدون autoplay؛ پیوند مستقیم آپارات همیشه هست؛ اگر ۱۵ ثانیه بارگذاری نشد پیام خطا نشان داده می‌شود. API خصوصی یا scraping استفاده نشده است.

## امنیت و حریم خصوصی
- Markdown با `rehype-sanitize` پاک‌سازی می‌شود (HTML خام اجرا نمی‌شود).
- زمین‌بازی HTML: `iframe sandbox=""` (بدون اسکریپت، فرم، پنجره) + CSP داخل srcdoc (`default-src 'none'`).
- نشانی‌های بیرونی باید `https` باشند (اعتبارسنجی build).
- بدون ردیاب، تحلیل‌گر، کوکی یا کلید API. فونت خودمیزبان.
- هر چیزی که در `content/` است عمومی است؛ پاسخ آزمون‌ها هم در مرورگر دیده می‌شود (در صفحه توضیح داده شده).

## عملکرد
- تقسیم کد بر اساس مسیر؛ ابزارها، جست‌وجو و Markdown هرکدام chunk جدا.
- بستهٔ اصلی ≈ ۱۴۴KB gzip (React + Router + Radix Dialog + محتوا)؛ CSS ≈ ۹٫۷KB gzip.
- `zod/mini` در مرورگر به‌جای zod کامل؛ zod کامل فقط در build.
- زمین‌بازی بدون ویرایشگر سنگین (textarea ساده)، پس وابستگی اضافه‌ای لازم نیست.
- اندازه‌گیری واقعی: [TEST_REPORT.md](TEST_REPORT.md).

## SEO و prerender
گوگل فقط HTML را فوراً می‌بیند و بخش بعد از `#` را نادیده می‌گیرد؛ پس سایت از مسیر تمیز + HTML پیش‌ساخته استفاده می‌کند:
- `pnpm build` = typecheck ← `vite build` (بستهٔ مرورگر) ← `scripts/prerender.ts`. این اسکریپت با `src/entry-server.tsx` (باندل SSR و `react-dom/static`) **همهٔ مسیرهای `src/app/site-routes.ts`** را رندر می‌کند و برای هرکدام `<مسیر>/index.html` می‌نویسد؛ مرورگر همان HTML را hydrate می‌کند. خروجی همچنین شامل `404.html` (سند خطای هاست؛ `noindex`) و `sitemap.xml` است.
- محتوای هر مسیر مرتب‌شده در `<head>`: `<title>`، توضیح، `canonical`، Open Graph/Twitter (با `og-image.png` یا تصویر بندانگشتی ویدیو). همه را `usePageMeta` در هر صفحه تعیین می‌کند؛ هنگام build مقدارها در collector جمع و در قالب `index.html` بین نشانگرهای `<!--SEO:START-->` و `<!--SEO:END-->` جایگزین می‌شوند، و در مرورگر هنگام ناوبری به‌روز می‌شوند (`src/lib/seo.ts`).
- داده‌های ساخت‌یافته (JSON-LD، `src/lib/jsonld.ts`): `WebSite` (خانه)، `Course`، `LearningResource` (درس‌نامه، تمرین، آزمون، پروژه)، `VideoObject` (فقط با تصویر بندانگشتی و `updated`؛ شرط گوگل) و `BreadcrumbList` (از ردنان هر صفحه).
- صفحه‌های `search` و `my-learning` و `404` هم‌چنان ساخته می‌شوند (با refresh باز می‌شوند) ولی `noindex` هستند و در sitemap نیستند.
- نشانی عمومی از `SITE_URL` (یا `url` در `content/site.yaml`) می‌آید. بدون آن canonical، تگ‌های اجتماعی و sitemap ساخته نمی‌شود (هشدار می‌دهد).
- نشانی با اسلش پایانی استاندارد است (`/courses/10/`)، چون هاست ایستا آن را از `index.html` پوشه می‌دهد.
- صفحه‌هایی که با query باز می‌شوند (`?q=`, `?mode=exam`) hydrate نمی‌شوند و از صفر رندر می‌شوند، چون HTML پیش‌ساخته برای نشانی بدون query است.
- در HTML پیش‌ساخته داده‌های شخصی (پیشرفت، ذخیره‌ها) نیست؛ `useLearning` در رندر سرور و اولین hydrate حالت خالی دارد و بعد مقدار واقعی را می‌گیرد. کد وابسته به مرورگر (`matchMedia`، `navigator.clipboard`) باید با `useSyncExternalStore` و مقدار سرور نوشته شود (`useMediaQuery`)، وگرنه خطای hydration (React #418) می‌دهد؛ آزمون e2e «every prerendered page hydrates without errors» همهٔ صفحه‌ها را با این معیار می‌سنجد.

## تصمیم‌ها
- shadcn/ui: CLI استفاده نشد؛ primitiveهای Radix با همان الگو (cva + `cn`) دستی نوشته شدند تا ظاهر شبیه پیش‌فرض shadcn نشود و بسته کوچک بماند.
- `select` بومی برای فیلترها: روی موبایل بهتر، بدون لرزش، دسترس‌پذیر.
- منوی «بیشتر» disclosure ساده است، نه Radix Dropdown (۱۰۰KB+ کمتر).
