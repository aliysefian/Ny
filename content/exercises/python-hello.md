---
id: python-hello
title: برنامهٔ سلام و جمع دو عدد
category: python
grade: 10
course: electronic-content-programming
module: 1
difficulty: beginner
estimatedMinutes: 20
objective: برنامه‌ای بنویسی که اسم کاربر را بگیرد، سلام کند و مجموع دو عدد را حساب کند.
prerequisites:
  - نصب بودن پایتون یا استفاده از یک محیط آنلاین پایتون
tools:
  - پایتون ۳
  - یک ویرایشگر متن
steps:
  - فایلی به نام hello.py بساز.
  - اسم کاربر را با input بگیر و در متغیر name بگذار.
  - با print به او سلام کن.
  - دو عدد را با int و input بگیر.
  - مجموع آن‌ها را با print نمایش بده.
  - برنامه را اجرا کن و با چند ورودی مختلف امتحانش کن.
expectedOutput: برنامه اسم را می‌پرسد، سلام می‌کند و مجموع دو عدد را درست نمایش می‌دهد.
criteria:
  - برنامه بدون خطا اجرا شود
  - ورودی عددی به int تبدیل شده باشد
  - خروجی با ورودی‌های مختلف درست باشد
notes:
  - بعد از دو نقطه و در بلوک‌ها، تورفتگی (فاصلهٔ ابتدای خط) مهم است؛ ولی در این تمرین بلوک نداریم.
sampleAnswer: |
  ```python
  name = input("اسمت چیه؟ ")
  print("سلام", name)
  a = int(input("عدد اول: "))
  b = int(input("عدد دوم: "))
  print("مجموع:", a + b)
  ```
lessons:
  - first-python-program
---
اگر خطای `ValueError` گرفتی، احتمالاً به‌جای عدد چیز دیگری وارد کرده‌ای. برنامه را دوباره اجرا کن و این بار عدد وارد کن.
