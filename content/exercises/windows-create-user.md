---
id: windows-create-user
title: ساخت و حذف حساب کاربری در ویندوز
category: windows
grade: 10
course: computer-systems
module: 2
difficulty: beginner
estimatedMinutes: 20
objective: با تنظیمات ویندوز و خط فرمان یک حساب کاربری استاندارد بسازی و بعد حذفش کنی.
prerequisites:
  - دسترسی به یک رایانه با ویندوز ۱۰ یا ۱۱
  - داشتن حساب مدیر
tools:
  - ویندوز ۱۰ یا ۱۱
  - Command Prompt
steps:
  - تنظیمات ویندوز را باز کن و به بخش Accounts و بعد Other users برو.
  - یک حساب جدید با نام کاربری student1 بساز و برایش یک رمز عبور خوب انتخاب کن.
  - مطمئن شو نوع حساب «استاندارد» است.
  - Command Prompt را با دسترسی مدیر باز کن و دستور net user را اجرا کن.
  - بررسی کن نام student1 در فهرست حساب‌ها هست.
  - با دستور net user student1 /delete حساب را حذف کن و دوباره net user را بزن.
expectedOutput: بعد از مرحلهٔ پنجم نام student1 در فهرست دیده می‌شود و بعد از مرحلهٔ ششم دیگر دیده نمی‌شود.
criteria:
  - حساب با نام درست ساخته شده باشد
  - نوع حساب استاندارد باشد
  - حذف حساب با دستور انجام شده باشد
notes:
  - روی رایانهٔ خودت یا رایانهٔ آزمایشگاه (با اجازهٔ معلم) تمرین کن.
  - هیچ‌وقت حساب مدیر اصلی را حذف نکن.
sampleAnswer: |
  ```bat
  net user student1 MyPass#123 /add
  net user
  net user student1 /delete
  net user
  ```
lessons:
  - windows-user-management
---
اگر دستور `net user` پیام «Access is denied» داد، یعنی Command Prompt را با دسترسی مدیر باز نکرده‌ای. روی آن راست‌کلیک کن و **Run as administrator** را بزن.

اگر نمی‌دانی نام حساب مدیر چیست، همان دستور `net user` فهرست همهٔ حساب‌ها را نشان می‌دهد.
