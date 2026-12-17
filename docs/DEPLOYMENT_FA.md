# راهنمای انتشار روی GitHub Pages

## یک‌بار تنظیم
1. مخزن را در GitHub بسازید و کد را روی شاخهٔ `main` بفرستید.
2. در GitHub: **Settings ← Pages ← Build and deployment ← Source** را روی **GitHub Actions** بگذارید.
   (این گزینه را فقط خود شما می‌توانید روشن کنید؛ بدون آن، مرحلهٔ deploy خطا می‌دهد.)
3. تمام. با هر push روی `main`، فایل `.github/workflows/deploy.yml` خودکار اجرا می‌شود.

نشانی سایت: `https://USERNAME.github.io/REPOSITORY/` (برای این مخزن: `https://aliysefian.github.io/Ny/`).
پیشرفت اجرا را در تب **Actions** ببینید.

## ورکفلو چه می‌کند؟
`deploy.yml`: checkout ← نصب Node و pnpm (با lockfile) ← اعتبارسنجی محتوا ← lint ← typecheck ← آزمون واحد ← build ← آپلود artifact ← deploy با اکشن‌های رسمی Pages.
دسترسی‌ها حداقلی است (`contents: read`, `pages: write`, `id-token: write`).
اگر محتوایی خطا داشته باشد (مثلاً شناسهٔ تکراری)، سایت **منتشر نمی‌شود** و پیام خطا در Actions نوشته شده است.

`ci.yml`: روی Pull Request همین مراحل را به‌علاوهٔ آزمون‌های Playwright اجرا می‌کند.

## نام کاربری و نام مخزن
هیچ‌جا در کد نوشته نشده‌اند. `deploy.yml` مسیر پایه (`BASE_PATH=/REPOSITORY/`) و نشانی عمومی (`SITE_URL`) را از `github.repository` می‌سازد. هر صفحه یک فایل HTML پیش‌ساخته با نشانی واقعی است (بدون `#`)، پس مسیر پایه هنگام build معلوم می‌شود.

## دامنهٔ اختصاصی (اختیاری)
1. در Settings ← Pages ← Custom domain دامنه را بنویسید.
2. در DNS برای دامنهٔ اصلی رکوردهای A به IPهای GitHub Pages و برای `www` یک CNAME به `USERNAME.github.io` بسازید (مقدارهای به‌روز در مستندات GitHub است).
3. در `deploy.yml` مقدار `SITE_URL` را به نشانی دامنهٔ خودتان (مثلاً `https://example.ir/`) و `BASE_PATH` را به `/` تغییر دهید (روی دامنهٔ اختصاصی سایت در ریشه است).
4. فایلی به نام `CNAME` حاوی نام دامنه داخل `public/` بگذارید تا در هر deploy حفظ شود.

## بررسی نسخهٔ ساخته‌شده روی رایانهٔ خودتان
```bash
SITE_URL=https://example.ir/ pnpm build && pnpm preview
```
`pnpm build` علاوه بر بستهٔ مرورگر، برای هر صفحه یک `index.html` و نیز `404.html` و `sitemap.xml` می‌سازد (`scripts/prerender.ts`). برای شبیه‌سازی زیرمسیر مخزن، آزمون‌های Playwright یک build جدا با `BASE_PATH=/learn-site/` را زیر `/learn-site/` اجرا می‌کنند.

## عیب‌یابی
| مشکل | راه حل |
| --- | --- |
| deploy با خطای 404 یا «Pages not enabled» تمام می‌شود | Source را روی GitHub Actions بگذارید (مرحلهٔ ۲) |
| build روی «validate» خطا می‌دهد | پیام را بخوانید؛ نام فایل و فیلد مشکل‌دار نوشته شده است. محلی `pnpm validate` را اجرا کنید |
| تغییر محتوا دیده نمی‌شود | چند دقیقه صبر کنید و با Ctrl+F5 صفحه را تازه کنید |

## انتشار روی ArvanCloud (یا هر S3 سازگار)
ورکفلو `.github/workflows/deploy-s3.yml` پس از اعتبارسنجی، lint، typecheck و آزمون‌ها، سایت را می‌سازد و همهٔ فایل‌های `dist/` را با `aws s3 sync --delete` در سطل قرار می‌دهد. فایل‌های دارای هش (`assets/*`) یک سال کش می‌شوند، فونت/تصویر/دانلودها یک ساعت، و همهٔ صفحه‌ها (`*.html`)، `robots.txt` و `sitemap.xml` همیشه `no-cache` هستند. ابتدا `assets/` و در آخر صفحه‌ها آپلود می‌شوند تا صفحه‌ای که زنده است هیچ‌وقت به فایل ناموجود اشاره نکند. پیش‌فرض‌ها: سطل `aliysefian`، ناحیهٔ `ir-thr-at1`، آدرس `https://s3.ir-thr-at1.arvanstorage.ir`.

### تنظیمات در GitHub (Settings ← Secrets and variables ← Actions)
| نوع | نام | توضیح |
| --- | --- | --- |
| **Secret** | `S3_ACCESS_KEY` | کلید دسترسی از پنل آروان: Object Storage ← Access keys |
| **Secret** | `S3_SECRET_KEY` | کلید محرمانه — هرگز داخل کد، چت یا issue نگذارید |
| Variable (اختیاری) | `S3_BUCKET` / `S3_REGION` / `S3_ENDPOINT` | برای سطل یا سرویس دیگر |
| Variable (اختیاری) | `S3_PREFIX` | پوشه داخل سطل |
| **Variable (لازم برای SEO)** | `SITE_URL` | نشانی دامنهٔ شما با اسلش پایانی، مثلاً `https://example.ir/`. canonical، sitemap و تصویر اشتراک‌گذاری از آن ساخته می‌شود. بدون آن ورکفلو هشدار می‌دهد و گوگل نمی‌تواند سایت را درست ایندکس کند |
| Variable (اختیاری) | `BASE_PATH` | فقط اگر سایت زیر یک زیرمسیر دامنه است (مثلاً `/learn/`)؛ پیش‌فرض `/` |

### تنظیمات سطل در پنل آروان
- دسترسی سطل را **عمومی (Public)** کنید تا فایل‌ها قابل خواندن باشند.
- **میزبانی وب‌سایت (Static Website) را روشن کنید:** سند اصلی (Index document) = `index.html`، سند خطا (Error document) = `404.html`. هر صفحه یک پوشه با `index.html` است (`/courses/10/` ← `courses/10/index.html`) و `404.html` برای نشانی‌های ناموجود با کد ۴۰۴ نشان داده می‌شود.
- دامنه را به همین نقطهٔ پایانی وب‌سایت (یا CDN جلوی آن) وصل کنید، نه به نشانی API/S3 سطل؛ نشانی API فایل HTML را به‌صورت وب‌سایت (پوشه ← index.html) سرو نمی‌کند.
- برای CDN/دامنهٔ اختصاصی از بخش CDN آروان استفاده کنید؛ بعد از هر انتشار اگر کش داشتید، آن را پاک کنید.

> **توجه:** ورکفلو روی سرورهای GitHub (خارج از ایران) اجرا می‌شود. اگر آروان اتصال از خارج از کشور را مسدود یا کند کند، آپلود خطا می‌دهد؛ در آن صورت `pnpm build` را محلی بزنید و `dist/` را با ابزار `aws s3 sync --endpoint-url ...` یا پنل آپلود کنید. این ورکفلو از اینجا آزمایش نشده است.

### بررسی بعد از اولین انتشار
1. `https://دامنه-شما/robots.txt` باید خط `Sitemap: https://دامنه-شما/sitemap.xml` داشته باشد و `/sitemap.xml` باز شود.
2. یک صفحهٔ عمیق را مستقیم باز کنید، هم با اسلش پایانی و هم بدون آن: `/courses/10/` و `/courses/10`. اگر نسخهٔ بدون اسلش ۴۰۴ داد، در تنظیمات سطل/CDN آروان «redirect به پوشه» یا «index document برای زیرپوشه‌ها» را روشن کنید (و در لینک‌هایی که بیرون می‌دهید اسلش پایانی بگذارید).
3. یک نشانی بی‌معنی مثل `/abc/xyz` باید صفحهٔ «پیدا نشد» بدهد.
4. در مرورگر View Source یک درس را باز کنید: باید `<title>` و `<link rel="canonical">` مخصوص همان درس و متن درس را ببینید.

## ثبت سایت در گوگل (Search Console)
1. به [Google Search Console](https://search.google.com/search-console) بروید ← Add property ← **Domain** و دامنه را بدهید. گوگل یک رکورد TXT می‌دهد؛ آن را در DNS دامنه بسازید و Verify کنید. (اگر DNS در دسترس نیست، «URL prefix» با فایل HTML یا تگ meta هم ممکن است.)
2. بخش **Sitemaps** ← `sitemap.xml` را وارد و Submit کنید. وضعیت باید Success باشد و تعداد صفحه‌های کشف‌شده با تعداد ردیف‌های sitemap برابر باشد.
3. بخش **URL Inspection** ← نشانی صفحهٔ اصلی و چند درس مهم را بزنید ← **Request indexing**.
4. بخش **Pages** (Indexing) را در روزهای بعد ببینید؛ ایندکس‌شدن معمولاً چند روز تا چند هفته طول می‌کشد. صفحه‌های `search`، `my-learning` و ۴۰۴ عمداً `noindex` هستند و باید «Excluded by noindex» دیده شوند.
5. همین کار را در [Bing Webmaster Tools](https://www.bing.com/webmasters) بکنید (می‌تواند از Search Console وارد کند).
6. برای بررسی داده‌های ساخت‌یافته از [Rich Results Test](https://search.google.com/test/rich-results) استفاده کنید (ویدیوها فقط وقتی `thumbnail` و `updated` در فایل ویدیو باشد `VideoObject` دارند).

برای رتبه‌گرفتن، عنوان و توضیح هر درس و ویدیو مهم است: عنوان‌های یکتا و توصیفی بنویسید و در متن درس/ویدیو چند جملهٔ توضیحی بگذارید (توضیح صفحه از `objectives` یا ابتدای متن ساخته می‌شود).
