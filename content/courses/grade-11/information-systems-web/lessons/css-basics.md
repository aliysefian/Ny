---
id: css-basics
title: آشنایی با CSS
grade: 11
course: information-systems-web
module: 1
order: 2
difficulty: beginner
estimatedMinutes: 25
objectives:
  - یک قانون CSS را بخوانی و بنویسی
  - رنگ، اندازهٔ قلم و فاصله‌ها را تنظیم کنی
  - تفاوت margin و padding را توضیح بدهی
prerequisites:
  - درس «ساختار یک صفحهٔ HTML»
exercises:
  - html-first-page
quizzes:
  - html-css-quiz
questionSets:
  - html-css-questions
---
## یک قانون CSS

هر قانون CSS از یک **انتخابگر** و چند **ویژگی** ساخته شده است:

```css
h1 {
  color: #245b50;
  font-size: 2rem;
}
```

اینجا انتخابگر `h1` است و دو ویژگی `color` و `font-size` به آن داده‌ایم.

## فاصله‌ها

- **padding:** فاصلهٔ *داخل* کادر، بین محتوا و لبه.
- **margin:** فاصلهٔ *بیرون* کادر، بین این عنصر و عنصرهای دیگر.

```css
.box {
  padding: 16px;
  margin: 24px;
  border: 1px solid #ccc;
}
```

## کلاس

برای استایل دادن به چند عنصر مشخص، به آن‌ها کلاس می‌دهیم:

```html
<p class="note">این یک یادداشت است.</p>
```

```css
.note {
  background: #f6ecd9;
  padding: 8px 12px;
}
```

> [!نکته]
> در صفحه‌های فارسی به‌جای `margin-left` از `margin-inline-start` استفاده کن تا اگر جهت صفحه عوض شد، چیدمان خراب نشود.
