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
هیچ‌جا در کد نوشته نشده‌اند. سایت با `base: './'` ساخته می‌شود و با HashRouter در هر زیرمسیری کار می‌کند؛ نشانی نهایی فقط برای `robots.txt`، `sitemap.xml` و تگ‌های اشتراک‌گذاری از `github.repository` ساخته می‌شود.

## دامنهٔ اختصاصی (اختیاری)
1. در Settings ← Pages ← Custom domain دامنه را بنویسید.
2. در DNS برای دامنهٔ اصلی رکوردهای A به IPهای GitHub Pages و برای `www` یک CNAME به `USERNAME.github.io` بسازید (مقدارهای به‌روز در مستندات GitHub است).
3. در `deploy.yml` مقدار `SITE_URL` را به نشانی دامنهٔ خودتان تغییر دهید (مثلاً `https://example.ir/`).
4. فایلی به نام `CNAME` حاوی نام دامنه داخل `public/` بگذارید تا در هر deploy حفظ شود.
چون مسیرها نسبی‌اند، نیازی به تغییر دیگری نیست.

## بررسی نسخهٔ ساخته‌شده روی رایانهٔ خودتان
```bash
pnpm build && pnpm preview
```
برای شبیه‌سازی زیرمسیر مخزن، آزمون‌های Playwright سایت را زیر `/learn-site/` اجرا می‌کنند (`tests/e2e/quality.spec.ts`).

## عیب‌یابی
| مشکل | راه حل |
| --- | --- |
| deploy با خطای 404 یا «Pages not enabled» تمام می‌شود | Source را روی GitHub Actions بگذارید (مرحلهٔ ۲) |
| build روی «validate» خطا می‌دهد | پیام را بخوانید؛ نام فایل و فیلد مشکل‌دار نوشته شده است. محلی `pnpm validate` را اجرا کنید |
| تغییر محتوا دیده نمی‌شود | چند دقیقه صبر کنید و با Ctrl+F5 صفحه را تازه کنید |

## انتشار روی AWS S3 (اختیاری)
ورکفلو `.github/workflows/deploy-s3.yml` پس از اعتبارسنجی، lint، typecheck و آزمون‌ها، سایت را می‌سازد و همهٔ فایل‌های ایستای `dist/` را با `aws s3 sync --delete` در سطل S3 قرار می‌دهد. فایل‌های دارای هش (`assets/*`) یک سال کش می‌شوند و `index.html`، `robots.txt` و `sitemap.xml` همیشه `no-cache` هستند.

در GitHub: **Settings ← Secrets and variables ← Actions**
| نوع | نام | توضیح |
| --- | --- | --- |
| Secret | `AWS_ACCESS_KEY_ID` | کلید دسترسی کاربر IAM |
| Secret | `AWS_SECRET_ACCESS_KEY` | کلید محرمانه — هرگز داخل کد یا چت نگذارید |
| Variable | `AWS_REGION` | مثلاً `eu-central-1` |
| Variable | `S3_BUCKET` | فقط نام سطل |
| Variable (اختیاری) | `S3_PREFIX` | پوشه داخل سطل |
| Variable (اختیاری) | `CLOUDFRONT_DISTRIBUTION_ID` | اگر باشد، کش CDN باطل می‌شود |
| Variable (اختیاری) | `SITE_URL` | نشانی عمومی برای robots/sitemap |

دسترسی حداقلی کاربر IAM: `s3:ListBucket` روی سطل، و `s3:PutObject`، `s3:DeleteObject` روی `arn:aws:s3:::BUCKET/*` (و `cloudfront:CreateInvalidation` در صورت استفاده).
سطل باید برای وب‌سایت تنظیم شود: ترجیحاً پشت CloudFront با Origin Access Control، یا Static website hosting با Index document برابر `index.html`. چون مسیرها با `#` هستند، به قانون بازنویسی یا صفحهٔ خطای ۴۰۴ نیاز نیست.
اگر یکی از مقدارها نباشد، ورکفلو با پیام روشن متوقف می‌شود.
