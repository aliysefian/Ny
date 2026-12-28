/** The 21 command entries of the course notes, in their original order, and where the lab teaches each one. */
export interface TextbookEntry {
  command: string
  name: string
  fa: string
  lessonId: string
  challengeIds: string[]
}
export const textbook: TextbookEntry[] = [
  { command: 'whoami', name: 'whoami', fa: 'نام کاربر فعلی را نشان می‌دهد.', lessonId: 'who-am-i', challengeIds: ['who-am-i'] },
  { command: 'who', name: 'who', fa: 'کاربران واردشده به سیستم را نشان می‌دهد.', lessonId: 'who-am-i', challengeIds: ['system-id-card'] },
  { command: 'sudo passwd root', name: 'passwd', fa: 'برای کاربر ریشه رمز تعیین می‌کند.', lessonId: 'sudo-passwd', challengeIds: ['become-admin'] },
  { command: 'su root', name: 'su', fa: 'به کاربر ریشه می‌رود.', lessonId: 'su-root', challengeIds: ['become-admin'] },
  { command: 'exit', name: 'exit', fa: 'از نشست فعلی خارج می‌شود.', lessonId: 'sessions-exit', challengeIds: ['nested-shells', 'become-admin'] },
  { command: 'clear', name: 'clear', fa: 'صفحهٔ ترمینال را پاک می‌کند.', lessonId: 'clear-screen', challengeIds: ['leave-no-trace'] },
  { command: 'history', name: 'history', fa: 'دستورهای قبلی را نشان می‌دهد.', lessonId: 'history', challengeIds: ['leave-no-trace'] },
  { command: 'history -c', name: 'history', fa: 'تاریخچهٔ دستورها را پاک می‌کند.', lessonId: 'history', challengeIds: ['leave-no-trace'] },
  { command: 'ls', name: 'ls', fa: 'محتوای پوشه را فهرست می‌کند.', lessonId: 'list-files', challengeIds: ['biggest-file'] },
  { command: 'ls -l', name: 'ls', fa: 'فهرست را با جزئیات نشان می‌دهد.', lessonId: 'list-files', challengeIds: ['strange-owner', 'biggest-file'] },
  { command: 'ls -a', name: 'ls', fa: 'فایل‌های مخفی را هم نشان می‌دهد.', lessonId: 'hidden-files', challengeIds: ['hidden-config'] },
  { command: 'ls -la', name: 'ls', fa: 'جزئیات همهٔ فایل‌ها، همراه با مخفی‌ها.', lessonId: 'hidden-files', challengeIds: ['strange-owner'] },
  { command: 'ls --help', name: 'ls', fa: 'راهنمای کوتاه دستور را چاپ می‌کند.', lessonId: 'help-man', challengeIds: ['read-the-manual'] },
  { command: 'man ls', name: 'man', fa: 'راهنمای کامل دستور را باز می‌کند.', lessonId: 'help-man', challengeIds: ['read-the-manual'] },
  { command: 'pwd', name: 'pwd', fa: 'مسیر جاری را نشان می‌دهد.', lessonId: 'current-path', challengeIds: ['find-your-location'] },
  { command: 'cd folder', name: 'cd', fa: 'وارد یک پوشه می‌شود.', lessonId: 'current-path', challengeIds: ['treasure-map'] },
  { command: 'cd ..', name: 'cd', fa: 'یک پوشه بالاتر می‌رود.', lessonId: 'moving-around', challengeIds: ['treasure-map'] },
  { command: 'cd /', name: 'cd', fa: 'به ریشهٔ سیستم فایل می‌رود.', lessonId: 'moving-around', challengeIds: ['back-and-forth'] },
  { command: 'cd ~', name: 'cd', fa: 'به پوشهٔ خانه می‌رود.', lessonId: 'moving-around', challengeIds: ['find-your-location'] },
  { command: 'mkdir school', name: 'mkdir', fa: 'پوشهٔ تازه می‌سازد.', lessonId: 'make-directory', challengeIds: ['organize-school'] },
  { command: 'nano file.txt', name: 'nano', fa: 'فایل را در ویرایشگر متن باز می‌کند یا می‌سازد.', lessonId: 'nano-create', challengeIds: ['first-document', 'fix-config'] },
]
