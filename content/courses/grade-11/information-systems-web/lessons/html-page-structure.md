---
id: html-page-structure
title: ساختار یک صفحهٔ HTML
grade: 11
course: information-systems-web
module: 1
order: 1
difficulty: beginner
estimatedMinutes: 25
objectives:
  - اسکلت یک صفحهٔ HTML را بنویسی
  - عنوان، پاراگراف، پیوند و تصویر اضافه کنی
  - زبان و جهت صفحهٔ فارسی را درست تنظیم کنی
exercises:
  - html-first-page
quizzes:
  - html-css-quiz
questionSets:
  - html-css-questions
---
## HTML چیست؟

HTML زبانی برای **مشخص کردن ساختار** صفحه‌های وب است: کجا عنوان است، کجا پاراگراف، کجا تصویر. ظاهر صفحه را با CSS تنظیم می‌کنیم.

## اسکلت یک صفحه

```html
<!DOCTYPE html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8">
    <title>صفحهٔ من</title>
  </head>
  <body>
    <h1>سلام!</h1>
    <p>این اولین صفحهٔ وب من است.</p>
  </body>
</html>
```

- `lang="fa"` زبان صفحه را مشخص می‌کند.
- `dir="rtl"` جهت نوشتن را از راست به چپ می‌کند. بدون آن، متن فارسی بد چیده می‌شود.
- `<head>` اطلاعات صفحه (مثل عنوان تب مرورگر) و `<body>` محتوای قابل‌دیدن را نگه می‌دارد.

## تگ‌های پرکاربرد

| تگ | کاربرد |
| --- | --- |
| `<h1>` تا `<h6>` | عنوان‌ها |
| `<p>` | پاراگراف |
| `<a href="...">` | پیوند |
| `<img src="..." alt="...">` | تصویر |
| `<ul>` و `<li>` | فهرست |

> همیشه برای تصویر `alt` بنویس. افرادی که صفحه را نمی‌بینند و از صفحه‌خوان استفاده می‌کنند، همین متن را می‌شنوند.
