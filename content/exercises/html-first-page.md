---
id: html-first-page
title: ساخت صفحهٔ معرفی خودم با HTML و CSS
category: html-css
grade: 11
course: information-systems-web
module: 1
difficulty: beginner
estimatedMinutes: 40
objective: یک صفحهٔ وب فارسی با عنوان، پاراگراف، فهرست و استایل ساده بسازی.
prerequisites:
  - آشنایی با ساختار صفحهٔ HTML
tools:
  - ویرایشگر متن یا ابزار «زمین‌بازی HTML و CSS» همین سایت
  - مرورگر
steps:
  - فایل index.html را با اسکلت کامل HTML و lang و dir مناسب بساز.
  - عنوان صفحه را داخل تگ title بنویس.
  - یک h1 برای نام خودت و یک p برای معرفی کوتاه اضافه کن.
  - یک فهرست ul با سه علاقه‌مندی بنویس.
  - با CSS رنگ عنوان را عوض کن و برای بدنه فاصلهٔ padding بگذار.
  - صفحه را در مرورگر باز کن و بررسی کن متن فارسی درست از راست به چپ نمایش داده می‌شود.
expectedOutput: صفحه‌ای که عنوان رنگی، پاراگراف و فهرست دارد و راست‌به‌چپ نمایش داده می‌شود.
criteria:
  - ساختار html و head و body درست باشد
  - lang و dir تنظیم شده باشند
  - حداقل دو ویژگی CSS استفاده شده باشد
notes:
  - برای تست سریع می‌توانی از صفحهٔ «ابزارها» زمین‌بازی HTML و CSS را باز کنی.
sampleAnswer: |
  ```html
  <!DOCTYPE html>
  <html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8">
    <title>معرفی من</title>
    <style>
      body { padding: 24px; font-family: sans-serif; }
      h1 { color: #245b50; }
    </style>
  </head>
  <body>
    <h1>سارا احمدی</h1>
    <p>من هنرجوی رشتهٔ کامپیوتر هستم.</p>
    <ul>
      <li>برنامه‌نویسی</li>
      <li>شبکه</li>
      <li>کتاب‌خوانی</li>
    </ul>
  </body>
  </html>
  ```
lessons:
  - html-page-structure
  - css-basics
---
اگر متن فارسی به‌هم‌ریخته نمایش داده شد، `dir="rtl"` را روی تگ `html` بررسی کن.
