# ساخت درس، چالش و سؤال آزمون

همه‌چیز داده است؛ برای افزودن چالش لازم نیست رابط کاربری را عوض کنی.

## چالش

در `src/features/linux-lab/curriculum/challenges.ts`:

1. اگر رایانهٔ شروع ویژه لازم است، یک ورودی به `environments` اضافه کن. مسیر نسبی یعنی داخل `/home/student`.

   ```ts
   diary: { files: { 'diary.txt': 'Dear diary...\n' } },
   ```

   `dirs`، `files` (با `mode`، `owner`، `group`)، `cwd`، `setup(m)` (پیش از ورود) و `after(m)` (بعد از ورود) در دسترس‌اند.
2. با `define({...})` چالش را بنویس: `id`، `moduleId`، `difficulty`، متن‌ها، `objectives`، سه `hints`، `explanationFa` و `solutions`.

امتیاز از سختی می‌آید: آسان ۲۰، متوسط ۳۵، سخت ۵۰.

## هدف‌ها (`objectives`)

نتیجه را بررسی کن، نه راه را؛ `chmod 600 f` و `chmod go= f` هر دو درست‌اند. فقط وقتی خود دستور موضوع آموزش است از `command_executed` استفاده کن.

| نوع | بررسی |
|---|---|
| `file_exists`، `directory_exists`، `file_not_exists` | وجود یا نبود مسیر |
| `file_content_matches` | `equals` (بدون حساسیت به فاصله و خط پایانی) یا `pattern`؛ `not` برعکس |
| `files_equal` | دو فایل جدا با محتوای یکسان |
| `permissions_match`، `owner_matches` | دسترسی (مثل `0o600`)، مالک و گروه |
| `working_directory_matches`، `current_user_matches` | نشست فعلی |
| `command_executed` | `command`، `options` (همهٔ شکل‌ها: `-la`، `-a -l`، `--all`)، `args`، `user`، `cwd`، `anyExit` |
| `output_matches` | خروجی واقعی دستور؛ `whole` یعنی کل خروجی |
| `session_exited` | خروج از نشست (`times`) |
| `user_exists`، `group_member` | حساب‌ها |
| `process_absent`، `interface_up`، `variable_set`، `alias_defined`، `home_smaller_than` | سیستم |

`keep: true` یعنی «از اول برقرار است و باید برقرار بماند» (مثلاً نسخهٔ اصلی پاک نشود).

«شاهدها» (`command_executed`، `output_matches`، `session_exited`) بعد از یک بار انجام باقی می‌مانند؛ بقیه همیشه وضعیت فعلی را نشان می‌دهند.

## راهنمایی‌ها

به ترتیب: مفهوم، ساختار، نمونهٔ کامل. دیدن سومی پیش از حل، نصف امتیاز را کم می‌کند.

## راه‌حل و تست

`solutions` اجباری است و در رابط نشان داده نمی‌شود. هر راه‌حل فهرستی از گام‌هاست:

```ts
[{ run: 'sudo passwd root', answers: ['student', 'abc', 'abc'] }, { run: 'nano a.txt', answers: [{ text: 'hello\n' }] }]
```

`tests/unit/linux-lab/curriculum.test.ts` برای هر چالش بررسی می‌کند: در شروع حل‌نشده است، هر راه‌حل آن را حل می‌کند، کار نامربوط و راه‌حل بدون گام آخر پذیرفته نمی‌شود. اگر یک اشتباه رایج را می‌شناسی، به فهرست `wrong` همان فایل اضافه کن.

## درس

در `curriculum/lessons/`. تمرین‌ها (`tasks`) پشت سر هم روی یک رایانه اجرا می‌شوند. متن `concept` از `` `code` `` و `**bold**` پشتیبانی می‌کند. درس فقط با اجرای واقعی همهٔ تمرین‌ها کامل می‌شود.

## سؤال آزمون

یک الگو به `templates` در `curriculum/exams.ts` اضافه کن. مقدارها را فقط از `r` (مولد عدد تصادفی با seed) بگیر تا آزمون بعد از بارگذاری دوباره همان بماند. هر سؤال پوشهٔ خودش را داشته باشد تا ترتیب حل مهم نباشد.

بعد از هر تغییر: `npx tsx scripts/linux-lab-docs.ts && pnpm test`.
