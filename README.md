# آموزش کامپیوتر با ناهید یوسفیان

وب‌سایت آموزشی فارسی (راست‌به‌چپ) برای هنرجویان هنرستان، رشتهٔ کامپیوتر: درس‌نامه، ویدیو (آپارات)، بانک سؤال، آزمون‌های خودسنجی، تمرین‌های عملی، پروژه، ابزارهای آموزشی و جست‌وجو.

سایت **کاملاً ایستا** است: بدون سرور، پایگاه داده یا ثبت‌نام. روی GitHub Pages اجرا می‌شود و پیشرفت هنرجو فقط در LocalStorage مرورگر خودش می‌ماند. **حالت روشن و تاریک** دارد (پیش‌فرض: روشن؛ با دکمهٔ سربرگ بین روشن، تاریک و مطابق سیستم قابل تغییر).

## فناوری‌ها
React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · Radix UI (کامپوننت‌ها به سبک shadcn/ui، دستی نوشته شده‌اند) · React Router (مسیرهای تمیز + prerender) · Zod · Fuse.js · react-markdown + remark-gfm + rehype-sanitize · فونت Vazirmatn (خودمیزبان) · Vitest · Testing Library · Playwright + axe.

## شروع سریع
```bash
pnpm install
pnpm dev            # اجرای محلی با بازخوانی خودکار (محتوا هم زنده بازخوانی می‌شود)
pnpm validate       # اعتبارسنجی همهٔ محتوا
pnpm test           # آزمون‌های واحد و یکپارچگی
pnpm test:e2e       # آزمون‌های Playwright (نیاز: pnpm exec playwright install chromium)
pnpm build          # ساخت نسخهٔ تولید در dist/
pnpm preview        # پیش‌نمایش نسخهٔ ساخته‌شده
pnpm content:new    # ساخت فایل محتوا (ویدیو / درس‌نامه / اطلاعیه) بدون دانستن YAML
```

## افزودن محتوا
معلم بدون دست زدن به کد React محتوا اضافه می‌کند: فایل‌های Markdown/YAML داخل `content/`. راهنمای ساده و گام‌به‌گام: [`docs/CONTENT_GUIDE_FA.md`](docs/CONTENT_GUIDE_FA.md).

## انتشار
هر push روی شاخهٔ `main` سایت را با GitHub Actions روی GitHub Pages منتشر می‌کند. راهنما: [`docs/DEPLOYMENT_FA.md`](docs/DEPLOYMENT_FA.md).
نشانی سایت: `https://USERNAME.github.io/REPOSITORY/`

## مستندات
| فایل | موضوع |
| --- | --- |
| [docs/CONTENT_GUIDE_FA.md](docs/CONTENT_GUIDE_FA.md) | راهنمای محتوا برای معلم |
| [docs/DEPLOYMENT_FA.md](docs/DEPLOYMENT_FA.md) | انتشار و دامنهٔ اختصاصی |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | رنگ، فونت، فاصله، اصول طراحی |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | ساختار فنی و تصمیم‌ها |
| [docs/linux-lab/](docs/linux-lab/ARCHITECTURE.md) | آزمایشگاه لینوکس: [معماری](docs/linux-lab/ARCHITECTURE.md)، [دستورها](docs/linux-lab/COMMANDS.md)، [برنامهٔ درسی](docs/linux-lab/CURRICULUM.md)، [ساخت چالش](docs/linux-lab/CHALLENGE_AUTHORING.md)، [آزمون‌ها](docs/linux-lab/TESTING.md)، [محدودیت‌ها](docs/linux-lab/LIMITATIONS.md) |
| [docs/TEST_REPORT.md](docs/TEST_REPORT.md) | نتیجهٔ واقعی آزمون‌ها و Lighthouse |

## وضعیت محتوا و محدودیت‌ها
- **فهرست درس‌ها و پودمان‌ها نمونهٔ قابل‌تنظیم است** (`curriculumVerified: false`) و هنوز با کتاب‌های درسی سال جاری تطبیق داده نشده است.
- **هیچ ویدیو، فایل دانلودی یا اطلاعات شخصی معلم ساخته نشده است.** تا وقتی معلم اضافه نکند، صفحه‌ها حالت «خالی» درست نشان می‌دهند و بخش‌های خالی «دربارهٔ من» پنهان‌اند.
- هر صفحه نشانی واقعی (بدون `#`) و فایل HTML پیش‌ساخته دارد تا گوگل بتواند آن را ایندکس کند. برای فعال‌شدن canonical و sitemap باید `SITE_URL` (نشانی دامنه) تنظیم شود؛ [DEPLOYMENT_FA.md](docs/DEPLOYMENT_FA.md) و بخش SEO در [ARCHITECTURE.md](docs/ARCHITECTURE.md).
- پخش‌کنندهٔ آپارات با ویدیوی واقعی آزمایش نشده است (محیط توسعه به آپارات دسترسی نداشت)؛ فقط قالب رسمی embed استفاده شده و در آزمون‌ها با یک پاسخ ساختگی بررسی شده است.

## مجوزها
کد پروژه: به انتخاب مالک مخزن. فونت Vazirmatn تحت SIL OFL 1.1 است (`public/fonts/OFL.txt`).
