# راهنمای افزودن محتوا (برای معلم)

نیازی به برنامه‌نویسی نیست. هر مطلب یک **فایل متنی** است داخل پوشهٔ `content`. فایل را می‌سازید، ذخیره می‌کنید و سایت خودش به‌روز می‌شود.

## قبل از شروع: دو راه کار

**راه ۱ — مستقیم در GitHub (بدون نصب هیچ‌چیز):**
۱. به صفحهٔ مخزن در GitHub بروید و وارد پوشهٔ مناسب (مثلاً `content/videos`) شوید.
۲. **Add file ← Create new file** را بزنید.
۳. نام فایل را بنویسید (مثلاً `binary-intro.md`) و متن را بچسبانید (نمونه‌ها پایین هستند).
۴. پایین صفحه **Commit changes** را بزنید.
۵. تب **Actions** را ببینید. اگر علامت سبز آمد، حدود ۲ دقیقه بعد سایت به‌روز است. اگر قرمز شد، روی آن کلیک کنید؛ پیام خطا می‌گوید کدام فایل و کدام قسمت مشکل دارد (مثلاً «شناسهٔ تکراری است»). فایل را اصلاح کنید؛ تا درست نشود، سایت **تغییر نمی‌کند** و نسخهٔ قبلی سالم می‌ماند.

**راه ۲ — روی رایانهٔ خودتان با مولد محتوا (بدون یادگیری YAML):**
```bash
pnpm install        # فقط بار اول
pnpm content:new    # به چند سؤال جواب بدهید؛ فایل درست ساخته می‌شود
pnpm validate       # بررسی می‌کند همه‌چیز درست است
pnpm dev            # سایت را روی رایانهٔ خودتان ببینید
```
بعد فایل ساخته‌شده را commit و push کنید (یا در GitHub آپلود کنید).

## چند قانون ساده
- بالای هر فایل یک بخش بین دو خط `---` هست. این بخش «مشخصات» است. نقطه‌دو‌نقطه `:` و فاصله‌ها را همان‌طور که در نمونه‌ها هست بنویسید.
- **`id`** یک نام انگلیسی کوچک و بدون فاصله است (با خط تیره): `windows-user-management`. هیچ دو مطلبی نباید `id` یکسان داشته باشند. نام فایل هم بهتر است همان باشد.
- پایه فقط `10`، `11` یا `12` است.
- **`course`** باید یکی از شناسه‌های داخل `content/courses/` باشد (مثلاً `computer-systems`). **`module`** شمارهٔ پودمان است.
- اگر مطلبی را هنوز آماده نمی‌دانید، `published: false` بنویسید؛ در سایت نمایش داده نمی‌شود.
- متن‌ها را می‌توانید با Markdown قالب بدهید: `## عنوان`، `**پررنگ**`، فهرست با `-`، کد با سه بک‌تیک.
- فقط محتوایی بگذارید که خودتان نوشته‌اید یا بازنشرش آزاد است.
- هرچه در سایت می‌گذارید **عمومی** است؛ شامل پاسخ آزمون‌ها.

## شناسهٔ درس‌ها (فعلی)
| پایه | شناسه | عنوان |
| --- | --- | --- |
| ۱۰ | `basic-technical-knowledge` | دانش فنی پایه |
| ۱۰ | `computer-systems` | نصب و راه‌اندازی سیستم‌های رایانه‌ای |
| ۱۰ | `electronic-content-programming` | تولید محتوای الکترونیک و برنامه‌سازی |
| ۱۱ | `programming-database` | توسعه برنامه‌سازی و پایگاه داده |
| ۱۱ | `information-systems-web` | پیاده‌سازی سیستم‌های اطلاعاتی و طراحی وب |
| ۱۲ | `network-hardware` | نصب و نگهداری تجهیزات شبکه و سخت‌افزار |
| ۱۲ | `ecommerce-network-security` | تجارت الکترونیک و امنیت شبکه |
| ۱۲ | `specialized-technical-knowledge` | دانش فنی تخصصی |

> نام درس‌ها و پودمان‌ها هنوز با کتاب درسی تطبیق داده نشده است. پس از بررسی، داخل `content/courses/grade-XX/<درس>/course.md` نام پودمان‌ها را اصلاح کنید و `curriculumVerified: true` بگذارید تا هشدار «تطبیق داده نشده» برداشته شود.

---

## ۱. افزودن ویدیوی آپارات
فایل: `content/videos/binary-intro.md`
```yaml
---
id: binary-intro
title: آشنایی با اعداد دودویی
aparat: https://www.aparat.com/v/abc123
grade: 10
course: basic-technical-knowledge
module: 3
duration: "12:30"
objectives:
  - بدانی چرا رایانه از مبنای ۲ استفاده می‌کند
lessons: [binary-numbers]
exercises: []
updated: 2026-12-09
---
توضیح کوتاهی دربارهٔ ویدیو (اختیاری).
```
- `aparat`: نشانی صفحهٔ ویدیو در آپارات (`https://www.aparat.com/v/...`) یا فقط همان کد آخر نشانی. نشانی سایت‌های دیگر پذیرفته نمی‌شود.
- `thumbnail: images/binary-intro.webp` اختیاری است (فایل را در `public/images` بگذارید). اگر ننویسید، یک زمینهٔ ساده نمایش داده می‌شود.
- `lessons` و `exercises` شناسهٔ درس‌نامه‌ها و تمرین‌های مرتبط هستند (اختیاری).
- ویدیو تا وقتی هنرجو دکمهٔ پخش را نزند از آپارات بارگذاری نمی‌شود. زیر ویدیو پیوند مستقیم آپارات هم هست.

## ۲. ساخت درس‌نامه
فایل: `content/courses/grade-10/basic-technical-knowledge/lessons/binary-numbers.md` (داخل پوشهٔ `lessons` همان درس)
```yaml
---
id: binary-numbers
title: سیستم اعداد دودویی
grade: 10
course: basic-technical-knowledge
module: 3
order: 1
difficulty: beginner      # beginner | intermediate | advanced
estimatedMinutes: 20
objectives:
  - ارزش مکانی در مبنای ۲ را بشناسی
questionSets: [binary-number-system-questions]
quizzes: [number-systems-quiz]
---
## چرا دودویی؟

متن درس را اینجا بنویسید...
```
مثال کد: بین دو خط ```` ```python ```` و ```` ``` ```` بنویسید. کد همیشه چپ‌به‌راست نمایش داده می‌شود.

## ۳. افزودن سؤال امتحانی
فایل: `content/questions/my-exam.yaml` (هر فایل یک مجموعه سؤال است)
```yaml
id: my-exam
title: نمونه سؤال نوبت اول
grade: 10
course: basic-technical-knowledge
module: 3          # اختیاری
term: first        # first | second | module | retake | practice
questions:
  - id: q1
    type: mcq              # mcq | truefalse | short | descriptive | practical
    text: عدد دودویی 101 برابر کدام عدد است؟
    options: ["3", "4", "5", "6"]
    correct: 2             # شمارهٔ گزینهٔ درست؛ از صفر شروع می‌شود (گزینهٔ اول = 0)
    score: 0.5
    difficulty: beginner
    explanation: "4 + 0 + 1 = 5"
  - id: q2
    type: truefalse
    text: هر بایت هشت بیت است.
    correct: true          # true یا false
  - id: q3
    type: descriptive
    text: دلیل استفاده از مبنای ۲ را توضیح بده.
    answer: |
      مدارها دو حالت دارند...
    score: 1.5
```
- برای `short`، `descriptive` و `practical` حتماً `answer` بنویسید.
- کد داخل سؤال: `code: { language: python, text: "print(1)" }`. تصویر: `image: { src: images/a.webp, alt: توضیح تصویر }` (نوشتن `alt` الزامی است).
- هنرجو می‌تواند هر مجموعه را **با پاسخ** یا **بدون پاسخ** چاپ کند (دکمه‌های بالای صفحهٔ مجموعه؛ در پنجرهٔ چاپ می‌شود PDF ذخیره کرد).

## ۴. ساخت آزمون خودسنجی
فایل: `content/quizzes/my-quiz.yaml` — فقط سؤال چهارگزینه‌ای و درست/نادرست، و **توضیح پاسخ برای هر سؤال الزامی است.**
```yaml
id: my-quiz
title: آزمون مبناها
description: ده سؤال دربارهٔ اعداد دودویی.
grade: 10
course: basic-technical-knowledge
module: 3
timeLimitMinutes: 10      # اختیاری
lessons: [binary-numbers]
questions:
  - id: q1
    type: mcq
    text: به هر رقم دودویی چه می‌گویند؟
    options: [بایت, بیت, کلمه]
    correct: 1
    explanation: هر رقم دودویی یک بیت است.
  - id: q2
    type: truefalse
    text: مبنای ۲ فقط رقم‌های ۰ و ۱ دارد.
    correct: true
    explanation: درست است.
```
به هنرجو گفته می‌شود که این آزمون برای تمرین است و امتحان رسمی نیست؛ چون پاسخ‌ها در مرورگر قابل دیدن هستند، از آن برای نمره‌دهی رسمی استفاده نکنید.

## ۵. بارگذاری PDF (جزوه)
۱. فایل را داخل `public/downloads/` بگذارید (مثلاً `binary-notes.pdf`). نام فایل انگلیسی و بدون فاصله باشد.
۲. فایل `content/resources/binary-notes.yaml` را بسازید:
```yaml
id: binary-notes
title: جزوهٔ مبناهای عددی
description: خلاصهٔ پودمان سوم همراه با مثال.
type: pdf             # pdf | worksheet | slides | code | link | textbook | exam
grade: 10
course: basic-technical-knowledge
module: 3
file: downloads/binary-notes.pdf
```
برای پیوند بیرونی به‌جای `file` بنویسید `url: https://...` (فقط https). حجم فایل خودکار نشان داده می‌شود. اگر فایل در پوشه نباشد، ساخت سایت خطا می‌دهد (تا دکمهٔ خراب منتشر نشود).

## ۶. تمرین عملی
فایل: `content/exercises/<id>.md`. مثال کامل: `content/exercises/windows-create-user.md`. بخش‌ها: `objective` (هدف)، `prerequisites`، `tools`، `steps` (مراحل؛ هنرجو تیک می‌زند)، `expectedOutput`، `criteria`، `notes`، `sampleAnswer`. متن زیر مشخصات ("راهنمای حل") در تمرین نمایش داده می‌شود. `category`: `windows | linux | networking | programming | python | html-css | databases | hardware | office | security`.

## ۷. انتشار اطلاعیه
فایل: `content/announcements/exam-date.md`
```yaml
---
id: exam-date
title: زمان امتحان پودمان سوم
date: 2026-12-20      # میلادی به شکل سال-ماه-روز؛ در سایت به شمسی نمایش داده می‌شود
pinned: false         # true = بالای فهرست می‌ماند
grade: 10             # اختیاری
---
امتحان پودمان سوم روز ... برگزار می‌شود.
```

## ۸. به‌روزرسانی صفحهٔ «دربارهٔ من»
فایل `content/teacher.yaml` را ویرایش کنید. **هر بخشی که خالی باشد در سایت نمایش داده نمی‌شود.** فقط اطلاعات واقعی بنویسید؛ هیچ مدرک یا سابقه‌ای از طرف ما ساخته نشده است. عکس را داخل `public/images/` بگذارید و `photo: images/teacher.webp` و `photoAlt` را بنویسید.

## ۹. پروژهٔ دانش‌آموزی
فایل `content/projects/<id>.md`؛ نمونه‌ها در همان پوشه‌اند. نام، عکس یا اطلاعات شخصی دانش‌آموزان را **بدون اجازهٔ کتبی** منتشر نکنید.

## ۱۰. انتشار تغییرات با GitHub
هر تغییر روی شاخهٔ `main` = انتشار خودکار. اگر می‌خواهید قبل از انتشار کسی (یا خودتان) آن را بازبینی کند، از **Create a new branch + Pull Request** استفاده کنید؛ با ادغام (Merge) منتشر می‌شود. برای بازگشت به نسخهٔ قبل، در تب **Commits** روی تغییر کلیک و **Revert** را بزنید.

## پیام‌های خطای رایج
| پیام | معنی و راه حل |
| --- | --- |
| شناسهٔ «x» تکراری است | دو فایل یک `id` دارند؛ یکی را عوض کنید |
| درس «x» پیدا نشد | `course` را از جدول بالا کپی کنید |
| پودمان ۷ در درس «x» تعریف نشده | شمارهٔ `module` را اصلاح کنید یا پودمان را به `course.md` اضافه کنید |
| نشانی آپارات معتبر نیست | از `https://www.aparat.com/v/...` استفاده کنید |
| correct باید شمارهٔ گزینهٔ درست باشد | شماره از صفر شروع می‌شود و باید از تعداد گزینه‌ها کمتر باشد |
| فایل «downloads/...» پیدا نشد | فایل را داخل `public/downloads` بگذارید و نام را دقیق بنویسید |
| بالای فایل باید بخش اطلاعات وجود داشته باشد | دو خط `---` اول و بعد از مشخصات را فراموش نکنید |
| Unrecognized key | یکی از نام‌های مشخصات غلط تایپ شده است |

## چه محتوایی هنوز باید شما اضافه کنید؟
فهرست کامل در پایان گزارش تحویل آمده است: ویدیوهای واقعی آپارات، جزوه‌ها و برگه‌ها، تطبیق نام پودمان‌ها با کتاب، سؤال‌ها و آزمون‌های بیشتر، اطلاعات صفحهٔ «دربارهٔ من»، عکس واقعی (اختیاری)، و نشانی کانال آپارات.

## تصاویر
نمونهٔ ظاهر صفحه‌ها در `docs/screenshots/` است (مثلاً `home-desktop.png`، `lesson-mobile.png`).
