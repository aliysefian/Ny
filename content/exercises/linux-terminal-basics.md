---
id: linux-terminal-basics
title: آشنایی با خط فرمان لینوکس
category: linux
grade: 10
course: computer-systems
difficulty: beginner
estimatedMinutes: 25
objective: با چند دستور پایهٔ خط فرمان در پوشه‌ها حرکت کنی و فایل بسازی.
prerequisites:
  - دسترسی به یک ترمینال لینوکس (یا ماشین مجازی)
tools:
  - ترمینال لینوکس
steps:
  - با دستور pwd بنویس الان در کدام پوشه هستی.
  - با دستور mkdir class پوشه‌ای به نام class بساز.
  - با cd class وارد آن شو و دوباره pwd را بزن.
  - با دستور touch notes.txt یک فایل خالی بساز.
  - با دستور ls -l فایل‌ها را فهرست کن.
  - با cd .. به پوشهٔ قبلی برگرد.
expectedOutput: در مرحلهٔ پنجم، فایل notes.txt در فهرست نمایش داده می‌شود.
criteria:
  - همهٔ دستورها بدون خطا اجرا شوند
  - پوشه و فایل با نام درست ساخته شده باشند
notes:
  - لینوکس بین حروف بزرگ و کوچک فرق می‌گذارد؛ Class و class دو نام متفاوت‌اند.
sampleAnswer: |
  ```bash
  pwd
  mkdir class
  cd class
  pwd
  touch notes.txt
  ls -l
  cd ..
  ```
---
با کلید `Tab` نام فایل‌ها و پوشه‌ها را خودکار کامل کن. با کلید جهت بالا هم می‌توانی دستورهای قبلی را دوباره بیاوری.
