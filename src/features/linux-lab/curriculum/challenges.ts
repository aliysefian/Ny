import type { ChallengeDefinition, EnvironmentSpec } from './types'

const H = '/home/student'
const RECORDS = `id,name,major,score
101,Ali Karimi,Network,18
102,Sara Ahmadi,Programming,20
103,Reza Moradi,Network,11
104,Mina Jafari,Network,17
105,Hassan Rezaei,Design,15
106,Zahra Hosseini,Programming,19
107,Amir Ghasemi,Network,9
108,Niloofar Sadeghi,Design,20
`
const AUTH_LOG = Array.from({ length: 30 }, (_, i) => {
  const t = `Jan 12 1${i % 10}:${String((i * 7) % 60).padStart(2, '0')}:0${i % 10} linux-lab sshd[${900 + i}]:`
  return i % 6 === 2 ? `${t} Failed password for ${i % 4 ? 'guest' : 'admin'} from 192.168.1.77` : `${t} Accepted password for student from 192.168.1.20`
}).join('\n') + '\n'

/** Starting computers, by id. A challenge never touches the free-practice computer. */
export const environments: Record<string, EnvironmentSpec> = {
  default: {},
  'someone-else': { setup: (m) => m.setPassword('root', 'linux123') },
  'far-from-home': { cwd: '/usr/share' },
  'hidden-config': { files: { 'app/readme.txt': 'The settings file of this app is hidden.\n', 'app/.app-config': 'color=green\ncode=7341\n' }, cwd: 'app' },
  'missing-file': { files: { 'Documents/term1/history/notes.txt': 'notes\n', 'Documents/term1/math/exercises.txt': '1+1\n', 'Documents/term2/network/lab/project-final.txt': 'FINAL PROJECT: school network map\n', 'Downloads/temp/old/project-draft.txt': 'draft\n' } },
  diary: { files: { 'diary.txt': 'Dear diary...\n', 'public.txt': 'Hello everyone\n' } },
  'backup-project': { files: { 'website/index.html': '<h1>My school</h1>\n', 'website/css/style.css': 'h1 { color: teal }\n', 'website/img/logo.txt': 'LOGO\n' } },
  records: { files: { 'records.csv': RECORDS } },
  'nested-shells': { after: (m) => { m.openSession('student', 'bash', false); m.session.cwd = '/tmp'; m.openSession('student', 'bash', false); m.session.cwd = '/etc' } },
  treasure: { files: { 'start.txt': 'Clue 1: enter the folder "island" and read map.txt\n', 'island/map.txt': 'Clue 2: go to the folder "cave" inside this one and read stone.txt\n', 'island/cave/stone.txt': 'Clue 3: go two levels up, then into "beach". The treasure is there.\n', 'island/beach/wrong.txt': 'Not here! Read the clue again: TWO levels up from the cave.\n', 'beach/treasure.txt': 'You found the treasure: GOLD-2026\n' } },
  sizes: { files: { 'reports/january.txt': 'r'.repeat(1200) + '\n', 'reports/february.txt': 'r'.repeat(300) + '\n', 'reports/march.txt': 'r'.repeat(5400) + '\n', 'reports/april.txt': 'r'.repeat(800) + '\n', 'reports/may.txt': 'r'.repeat(2500) + '\n' }, dirs: ['big'] },
  'strange-owner': { files: { 'shared/plan.txt': 'plan\n', 'shared/list.txt': 'list\n', 'shared/.trace': { text: 'who made me?\n', owner: 'www-data' } } },
  'broken-config': { files: { 'server.conf': '# school web server\nport=8080\ncolour=bleu\nlanguage=fa\n' } },
  'clean-list': { files: { 'guests.txt': 'Ali\nDELETE ME\nSara\nReza\nDELETE ME\nMina\n' } },
  downloads: { files: { 'Downloads/cat.jpg': 'JPEG\n', 'Downloads/trip.jpg': 'JPEG\n', 'Downloads/school.jpg': 'JPEG\n', 'Downloads/book.pdf': 'PDF\n', 'Downloads/exam.pdf': 'PDF\n', 'Downloads/song.mp3': 'MP3\n' } },
  'temp-files': { files: { 'work/report.txt': 'important\n', 'work/a.tmp': 'x\n', 'work/b.tmp': 'x\n', 'work/cache.tmp': 'x\n', 'work/template.txt': 'keep me\n', 'work/old-build/out/main.o': 'x\n', 'work/old-build/log.txt': 'x\n' }, cwd: 'work' },
  script: { files: { 'greet.sh': '#!/bin/bash\necho "Hello $USER, your script works!"\n' } },
  'shared-folder': { setup: (m) => m.setPassword('root', 'linux123') },
  'locked-folder': { files: { 'locked/message.txt': 'The door code is 4482\n' }, after: (m) => { m.fs.peek(`${H}/locked`)!.permissions = 0 } },
  'auth-log': { files: { 'logs/auth.log': AUTH_LOG } },
  duplicates: { files: { 'emails.txt': 'sara@school.example\nali@school.example\nsara@school.example\nmina@school.example\nali@school.example\nreza@school.example\nsara@school.example\n' } },
  chapters: { files: { 'ch1.txt': 'Chapter 1: Terminal\n', 'ch2.txt': 'Chapter 2: Files\n', 'ch3.txt': 'Chapter 3: Users\n' } },
  runaway: { after: (m) => { m.procs.spawn({ user: 'student', command: './miner --hidden', cpu: 98.6, rss: 610_000, stubborn: true, pid: 2877 }, m.now()); m.procs.spawn({ user: 'student', command: './music-player', cpu: 1.2, rss: 88_000, pid: 2903 }, m.now()) } },
  'full-disk': { files: { 'Documents/thesis.txt': 'My important thesis\n', 'Pictures/family.txt': 'photo\n', '.cache/browser/data1.bin': 'x'.repeat(120_000), '.cache/browser/data2.bin': 'x'.repeat(90_000), 'Downloads/manual.txt': 'm'.repeat(6000) } },
  'network-down': { setup: (m) => { m.net.interfaces.eth0!.up = false } },
  'dead-host': { setup: (m) => { m.net.hosts.find((h) => h.name === 'printer.lab')!.down = false; m.net.hosts.push({ name: 'pc1.lab', ip: '192.168.1.41', rtt: 0.7, hops: [] }, { name: 'pc2.lab', ip: '192.168.1.42', rtt: 0.7, hops: [], down: true }, { name: 'pc3.lab', ip: '192.168.1.43', rtt: 0.9, hops: [] }) } },
  website: { files: { 'site/index.html': '<h1>Honarestan</h1>\n', 'site/about.html': '<p>About us</p>\n' } },
  'backup-script': { files: { 'Documents/essay.txt': 'essay\n', 'Documents/plan.txt': 'plan\n' } },
  'final-project': { files: { 'inbox/students.csv': RECORDS, 'inbox/old/readme.txt': 'old\n', 'inbox/junk.tmp': 'x\n' }, setup: (m) => m.setPassword('root', 'linux123') },
}

const XP = { beginner: 20, intermediate: 35, advanced: 50 } as const
type Draft = Omit<ChallengeDefinition, 'rewards' | 'initialEnvironmentId'> & { env?: string }
const define = ({ env = 'default', ...c }: Draft): ChallengeDefinition => ({ ...c, initialEnvironmentId: env, rewards: { xp: XP[c.difficulty] } })

export const challenges: ChallengeDefinition[] = [
  /* ------------------------------------------------------------------ m01 */
  define({
    id: 'first-words', moduleId: 'm01', difficulty: 'beginner', titleFa: 'اولین پیام',
    scenarioFa: 'رایانهٔ آزمایشگاه تازه روشن شده است و باید ثابت کنی ترمینال کار می‌کند.',
    goalsFa: ['متن دقیق I am ready را روی صفحه چاپ کن.', 'تاریخ امروز را فقط به شکل سال-ماه-روز (مثل 2026-01-31) چاپ کن.'],
    objectives: [
      { type: 'output_matches', command: 'echo', pattern: '^I am ready$', textFa: 'متن I am ready چاپ شود' },
      { type: 'output_matches', pattern: '^\\d{4}-\\d{2}-\\d{2}$', textFa: 'تاریخ به شکل سال-ماه-روز چاپ شود' },
    ],
    hints: ['یک دستور برای تکرار متن داری و یک دستور برای تاریخ که «قالب» می‌پذیرد.', 'قالب تاریخ بعد از علامت + می‌آید؛ در راهنمای date دنبال %F بگرد.', 'echo I am ready و سپس date +%F'],
    explanationFa: 'date با یک آرگومان که با + شروع شود، خروجی را به شکل دلخواه می‌دهد. %F کوتاه‌شدهٔ %Y-%m-%d است.',
    solutions: [['echo I am ready', 'date +%F'], ['echo "I am ready"; date +%Y-%m-%d']],
  }),
  define({
    id: 'calendar-detective', moduleId: 'm01', difficulty: 'beginner', titleFa: 'کارآگاه تقویم',
    scenarioFa: 'جشن مدرسه ۱۵ مارس ۲۰۲۷ است و باید بدانی چه روزی از هفته می‌شود.',
    goalsFa: ['تقویم ماه سوم سال ۲۰۲۷ را نشان بده.', 'نام انگلیسی کوتاه آن روز (مثل Sun یا Tue) را با echo چاپ کن.'],
    objectives: [
      { type: 'output_matches', command: 'cal', pattern: 'March 2027', textFa: 'تقویم مارس ۲۰۲۷ نمایش داده شود' },
      { type: 'output_matches', command: 'echo', pattern: '^(Mon?|Monday)$', textFa: 'روز درست هفته چاپ شود' },
    ],
    hints: ['cal می‌تواند ماه و سال دلخواه بگیرد.', 'ساختار: cal ماه سال؛ ستون بالای عدد ۱۵ را بخوان.', 'cal 3 2027 و سپس echo Mon'],
    explanationFa: 'بسیاری از دستورها بدون آرگومان مقدار پیش‌فرض دارند (ماه جاری) و با آرگومان دقیق‌تر می‌شوند.',
    solutions: [['cal 3 2027', 'echo Mon']],
  }),
  /* ------------------------------------------------------------------ m02 */
  define({
    id: 'who-am-i', moduleId: 'm02', difficulty: 'beginner', titleFa: 'من چه کاربری هستم؟',
    scenarioFa: 'پشت رایانه‌ای نشسته‌ای که قبلاً نفر دیگری از آن استفاده می‌کرد. پیش از هر کاری باید بدانی با چه حسابی کار می‌کنی.',
    goalsFa: ['نام کاربر فعلی را پیدا کن.'],
    objectives: [{ type: 'command_executed', command: ['whoami', 'id'], textFa: 'نام کاربر فعلی نمایش داده شود' }],
    hints: ['سؤال «من کی هستم؟» را به انگلیسی بنویس.', 'سه کلمه که به هم چسبیده‌اند، با حروف کوچک.', 'whoami'],
    explanationFa: 'whoami نام کاربر مؤثر فعلی را چاپ می‌کند. id هم همین را همراه با شماره و گروه‌ها نشان می‌دهد.',
    solutions: [['whoami'], ['id -un']],
  }),
  define({
    id: 'system-id-card', moduleId: 'm02', difficulty: 'beginner', titleFa: 'شناسنامهٔ رایانه',
    scenarioFa: 'مسئول سایت مدرسه می‌خواهد شناسنامهٔ این رایانه را کامل کند.',
    goalsFa: ['نام رایانه را نشان بده.', 'نسخهٔ هستهٔ لینوکس را نشان بده.', 'کاربران واردشده را فهرست کن.'],
    objectives: [
      { type: 'output_matches', pattern: 'linux-lab', textFa: 'نام رایانه نمایش داده شود' },
      { type: 'output_matches', command: 'uname', pattern: '6\\.8\\.0', textFa: 'نسخهٔ هسته نمایش داده شود' },
      { type: 'command_executed', command: 'who', textFa: 'کاربران واردشده فهرست شوند' },
    ],
    hints: ['برای هر خواسته یک دستور جدا وجود دارد.', 'hostname، uname با گزینهٔ release و who', 'hostname و سپس uname -r و سپس who'],
    explanationFa: 'uname بدون گزینه فقط نام هسته را می‌دهد؛ -r نسخه و -a همه‌چیز را نشان می‌دهد.',
    solutions: [['hostname', 'uname -r', 'who'], ['uname -a', 'who']],
  }),
  define({
    id: 'nested-shells', moduleId: 'm02', difficulty: 'beginner', titleFa: 'تودرتو', env: 'nested-shells',
    scenarioFa: 'یکی دو پوستهٔ تازه داخل ترمینال باز کرده و رفته است. باید به نشست اصلی برگردی بدون اینکه خود ترمینال بسته شود.',
    goalsFa: ['دقیقاً از دو نشست درونی خارج شو تا به پوشهٔ خانه در نشست اصلی برسی.'],
    objectives: [
      { type: 'session_exited', times: 2, textFa: 'از هر دو نشست درونی خارج شوی' },
      { type: 'working_directory_matches', path: H, textFa: 'در نشست اصلی و پوشهٔ خانه باشی' },
    ],
    hints: ['هر بار فقط درونی‌ترین نشست بسته می‌شود.', 'دستور خروج را دو بار اجرا کن؛ سه بار نه!', 'exit و دوباره exit'],
    explanationFa: 'هر پوسته مسیر جاری خودش را دارد. با بستن نشست درونی، مسیر نشست قبلی همان‌جا که بود باقی مانده است.',
    solutions: [['exit', 'exit']],
  }),
  /* ------------------------------------------------------------------ m03 */
  define({
    id: 'find-your-location', moduleId: 'm03', difficulty: 'beginner', titleFa: 'من کجا هستم؟', env: 'far-from-home',
    scenarioFa: 'ترمینال را باز کرده‌ای ولی در پوشهٔ خانه نیستی.',
    goalsFa: ['مسیر جاری را پیدا کن.', 'به پوشهٔ خانه برگرد.'],
    objectives: [
      { type: 'command_executed', command: 'pwd', cwd: '/usr/share', textFa: 'مسیر جاری پیش از حرکت نمایش داده شود' },
      { type: 'working_directory_matches', path: H, textFa: 'مسیر جاری پوشهٔ خانه باشد' },
    ],
    hints: ['اول ببین کجایی، بعد حرکت کن.', 'pwd برای دیدن مسیر و cd با نشانهٔ خانه.', 'pwd و سپس cd ~'],
    explanationFa: 'cd بدون آرگومان، cd ~ و cd /home/student هر سه تو را به خانه می‌برند.',
    solutions: [['pwd', 'cd ~'], ['pwd', 'cd'], ['pwd', 'cd /home/student']],
  }),
  define({
    id: 'treasure-map', moduleId: 'm03', difficulty: 'beginner', titleFa: 'نقشهٔ گنج', env: 'treasure',
    scenarioFa: 'فایل start.txt اولین سرنخ یک گنج است. هر سرنخ تو را به پوشهٔ بعدی می‌فرستد.',
    goalsFa: ['سرنخ‌ها را دنبال کن (با cat بخوان).', 'وارد پوشه‌ای شو که گنج در آن است و فایل treasure.txt را بخوان.'],
    objectives: [
      { type: 'working_directory_matches', path: `${H}/beach`, textFa: 'در پوشهٔ گنج باشی' },
      { type: 'output_matches', pattern: 'GOLD-2026', textFa: 'متن گنج خوانده شود' },
    ],
    hints: ['سرنخ سوم را با دقت بخوان: «دو سطح بالاتر» از پوشهٔ cave.', 'دو سطح بالاتر می‌شود ../.. و بعد نام پوشه.', 'cd island/cave، بعد cd ../../beach و cat treasure.txt'],
    explanationFa: 'دو پوشه با نام beach وجود داشت. مسیر نسبی از پوشهٔ جاری حساب می‌شود، پس دانستن اینکه کجا هستی مهم است.',
    solutions: [['cat start.txt', 'cd island', 'cat map.txt', 'cd cave', 'cat stone.txt', 'cd ../../beach', 'cat treasure.txt']],
  }),
  define({
    id: 'back-and-forth', moduleId: 'm03', difficulty: 'beginner', titleFa: 'رفت و برگشت سریع',
    scenarioFa: 'باید سری به ریشهٔ سیستم و پوشهٔ گزارش‌ها بزنی و سریع بین دو پوشه جابه‌جا شوی.',
    goalsFa: ['به ریشهٔ سیستم فایل برو.', 'از آن‌جا به /var/log برو.', 'با میان‌بر «پوشهٔ قبلی» به ریشه برگرد.'],
    objectives: [
      { type: 'command_executed', command: 'cd', args: '^/var/log/?$|^var/log/?$', textFa: 'به /var/log بروی' },
      { type: 'command_executed', command: 'cd', args: '^-$', cwd: '/var/log', textFa: 'از میان‌بر پوشهٔ قبلی استفاده شود' },
      { type: 'working_directory_matches', path: '/', textFa: 'در پایان در ریشه باشی' },
    ],
    hints: ['cd یک میان‌بر برای برگشت به پوشهٔ قبلی دارد؛ در help cd دنبالش بگرد.', 'آن میان‌بر فقط یک خط تیره است.', 'cd / و سپس cd /var/log و سپس cd -'],
    explanationFa: 'cd - پوشهٔ قبلی را به یاد دارد و مسیرش را هم چاپ می‌کند؛ برای کار هم‌زمان در دو پوشه عالی است.',
    solutions: [['cd /', 'cd /var/log', 'cd -'], ['cd /', 'cd var/log', 'cd -']],
  }),
  /* ------------------------------------------------------------------ m04 */
  define({
    id: 'hidden-config', moduleId: 'm04', difficulty: 'beginner', titleFa: 'تنظیمات پنهان', env: 'hidden-config',
    scenarioFa: 'برنامه‌ای در پوشهٔ app تنظیماتش را در یک فایل مخفی نگه می‌دارد.',
    goalsFa: ['فایل مخفی را پیدا کن.', 'محتوای آن را بخوان و کد داخلش را ببین.'],
    objectives: [
      { type: 'command_executed', command: 'ls', options: ['a'], textFa: 'فایل‌های مخفی فهرست شوند' },
      { type: 'output_matches', pattern: 'code=7341', textFa: 'محتوای فایل مخفی خوانده شود' },
    ],
    hints: ['ls معمولی نام‌هایی را که با نقطه شروع می‌شوند نشان نمی‌دهد.', 'گزینهٔ all برای ls و بعد cat با نام کامل فایل، همراه با نقطه.', 'ls -a و سپس cat .app-config'],
    explanationFa: 'فایل مخفی فقط از فهرست کنار گذاشته می‌شود؛ هر کسی که اجازهٔ خواندن دارد می‌تواند آن را بخواند.',
    solutions: [['ls -a', 'cat .app-config'], ['ls -la', 'grep code .app-config']],
  }),
  define({
    id: 'biggest-file', moduleId: 'm04', difficulty: 'intermediate', titleFa: 'سنگین‌ترین گزارش', env: 'sizes',
    scenarioFa: 'پوشهٔ reports پنج گزارش دارد. بزرگ‌ترین آن‌ها باید جدا شود.',
    goalsFa: ['بزرگ‌ترین فایل پوشهٔ reports را پیدا کن.', 'فقط همان فایل را به پوشهٔ big ببر.'],
    objectives: [
      { type: 'file_exists', path: `${H}/big/march.txt`, textFa: 'بزرگ‌ترین فایل در پوشهٔ big باشد' },
      { type: 'file_not_exists', path: `${H}/reports/march.txt`, textFa: 'و دیگر در reports نباشد' },
      { type: 'file_exists', path: `${H}/reports/may.txt`, textFa: 'بقیهٔ گزارش‌ها سر جایشان بمانند', keep: true },
    ],
    hints: ['اندازهٔ فایل‌ها در فهرست با جزئیات دیده می‌شود.', 'ls گزینه‌ای برای مرتب‌سازی بر اساس Size دارد؛ بعد از پیدا کردن، mv.', 'ls -lS reports و سپس mv reports/march.txt big/'],
    explanationFa: 'ls -lS بزرگ‌ترین فایل را در خط اول می‌آورد. این ترکیب وقتی دیسک پر شده خیلی به کار می‌آید.',
    solutions: [['ls -lS reports', 'mv reports/march.txt big/'], ['ls -l reports', 'cd reports', 'mv march.txt ../big']],
  }),
  define({
    id: 'strange-owner', moduleId: 'm04', difficulty: 'intermediate', titleFa: 'ردپای ناشناس', env: 'strange-owner',
    scenarioFa: 'در پوشهٔ shared یک فایل مخفی هست که تو نساخته‌ای.',
    goalsFa: ['مالک آن فایل مخفی را پیدا کن.', 'نام مالک را در فایل owner.txt در پوشهٔ خانه بنویس.'],
    objectives: [
      { type: 'command_executed', command: ['ls', 'stat', 'find'], textFa: 'مشخصات فایل بررسی شود' },
      { type: 'file_content_matches', path: `${H}/owner.txt`, equals: 'www-data', textFa: 'نام درست مالک در owner.txt باشد' },
    ],
    hints: ['هم جزئیات لازم داری و هم فایل‌های مخفی.', 'در ls -la ستون سوم مالک است. برای نوشتن، echo و > یا نانو.', 'ls -la shared و سپس echo www-data > owner.txt'],
    explanationFa: 'www-data حسابی است که معمولاً سرویس وب با آن کار می‌کند. ستون سوم ls -l مالک و ستون چهارم گروه است.',
    solutions: [['ls -la shared', 'echo www-data > owner.txt'], ['stat -c %U shared/.trace > owner.txt']],
  }),
  /* ------------------------------------------------------------------ m05 */
  define({
    id: 'organize-school', moduleId: 'm05', difficulty: 'beginner', titleFa: 'مرتب کردن پوشهٔ مدرسه',
    scenarioFa: 'سال تحصیلی شروع شده و می‌خواهی برای هر درس یک پوشه داشته باشی.',
    goalsFa: ['در پوشهٔ خانه پوشهٔ school را بساز.', 'داخل آن سه پوشهٔ linux، network و programming بساز.'],
    objectives: [
      { type: 'directory_exists', path: `${H}/school/linux`, textFa: 'پوشهٔ school/linux' },
      { type: 'directory_exists', path: `${H}/school/network`, textFa: 'پوشهٔ school/network' },
      { type: 'directory_exists', path: `${H}/school/programming`, textFa: 'پوشهٔ school/programming' },
    ],
    hints: ['اول پوشهٔ بیرونی، بعد درونی‌ها؛ یا همه با هم.', 'mkdir چند نام را با هم می‌پذیرد و -p والد را می‌سازد.', 'mkdir school و سپس cd school و سپس mkdir linux network programming'],
    explanationFa: 'راه‌های زیادی به همین نتیجه می‌رسند؛ مثلاً mkdir -p school/{linux,network,programming} همه را با یک دستور می‌سازد.',
    solutions: [['mkdir school', 'cd school', 'mkdir linux network programming'], ['mkdir -p school/{linux,network,programming}'], ['mkdir -p /home/student/school/linux ~/school/network school/programming']],
  }),
  define({
    id: 'name-with-spaces', moduleId: 'm05', difficulty: 'intermediate', titleFa: 'نام‌های فاصله‌دار',
    scenarioFa: 'معلم گفته نام پوشه و فایل باید دقیقاً همین باشد؛ با فاصله!',
    goalsFa: ['پوشه‌ای با نام My Homework بساز.', 'داخل آن فایل خالی part 1.txt را بساز.', 'پوشه‌های اضافی My یا Homework باقی نماند.'],
    objectives: [
      { type: 'directory_exists', path: `${H}/My Homework`, textFa: 'پوشهٔ My Homework' },
      { type: 'file_exists', path: `${H}/My Homework/part 1.txt`, textFa: 'فایل part 1.txt داخل آن' },
      { type: 'file_not_exists', path: `${H}/My`, textFa: 'پوشهٔ اضافی My وجود نداشته باشد', keep: true },
    ],
    hints: ['پوسته فاصله را جداکنندهٔ آرگومان‌ها می‌داند.', 'نام را داخل نقل‌قول بگذار یا پیش از فاصله \\ بنویس.', 'mkdir "My Homework" و سپس touch "My Homework/part 1.txt"'],
    explanationFa: 'بدون نقل‌قول، mkdir My Homework دو پوشه می‌ساخت. به همین دلیل بیشتر کاربران لینوکس در نام‌ها به‌جای فاصله از - یا _ استفاده می‌کنند.',
    solutions: [['mkdir "My Homework"', 'touch "My Homework/part 1.txt"'], ['mkdir My\\ Homework', "cd 'My Homework'", 'touch part\\ 1.txt']],
  }),
  define({
    id: 'one-command-tree', moduleId: 'm05', difficulty: 'intermediate', titleFa: 'یک دستور، یک درخت',
    scenarioFa: 'باید آرشیو یک سال کامل را آماده کنی و وقت نداری پوشه‌ها را یکی‌یکی بسازی.',
    goalsFa: ['ساختار archive/2026 با دو زیرپوشهٔ term1 و term2 و در هرکدام پوشهٔ exams را بساز.', 'برای این کار از گزینهٔ -p استفاده کن.'],
    objectives: [
      { type: 'directory_exists', path: `${H}/archive/2026/term1/exams`, textFa: 'مسیر archive/2026/term1/exams' },
      { type: 'directory_exists', path: `${H}/archive/2026/term2/exams`, textFa: 'مسیر archive/2026/term2/exams' },
      { type: 'command_executed', command: 'mkdir', options: ['p'], textFa: 'از mkdir -p استفاده شود' },
    ],
    hints: ['-p همهٔ پوشه‌های میانی را هم می‌سازد.', 'دو مسیر کامل را با فاصله بنویس یا از {term1,term2} کمک بگیر.', 'mkdir -p archive/2026/{term1,term2}/exams'],
    explanationFa: 'پوسته پیش از اجرای mkdir، آکولاد را به دو مسیر کامل تبدیل می‌کند؛ خود mkdir چیزی از آکولاد نمی‌داند.',
    solutions: [['mkdir -p archive/2026/{term1,term2}/exams'], ['mkdir -p archive/2026/term1/exams archive/2026/term2/exams']],
  }),
  /* ------------------------------------------------------------------ m06 */
  define({
    id: 'first-document', moduleId: 'm06', difficulty: 'beginner', titleFa: 'اولین سند من',
    scenarioFa: 'باید اولین تمرین نوشتاری‌ات را در یک فایل تحویل بدهی.',
    goalsFa: ['با نانو فایل student.txt را در پوشهٔ خانه بساز.', 'متن دقیق My first Linux exercise را در آن بنویس و ذخیره کن.'],
    objectives: [
      { type: 'command_executed', command: 'nano', textFa: 'از ویرایشگر نانو استفاده شود' },
      { type: 'file_content_matches', path: `${H}/student.txt`, equals: 'My first Linux exercise', textFa: 'متن فایل درست باشد' },
    ],
    hints: ['ویرایشگر را با نام فایل باز کن.', 'بعد از نوشتن: Ctrl+O، Enter، Ctrl+X.', 'nano student.txt و نوشتن My first Linux exercise و سپس Ctrl+O، Enter، Ctrl+X'],
    explanationFa: 'اگر فایل وجود نداشته باشد نانو هنگام ذخیره آن را می‌سازد. با cat student.txt همیشه نتیجه را بررسی کن.',
    solutions: [[{ run: 'nano student.txt', answers: [{ text: 'My first Linux exercise\n' }] }]],
  }),
  define({
    id: 'fix-config', moduleId: 'm06', difficulty: 'intermediate', titleFa: 'تعمیر فایل تنظیمات', env: 'broken-config',
    scenarioFa: 'سرور مدرسه بالا نمی‌آید، چون در فایل server.conf دو غلط املایی در یک خط هست.',
    goalsFa: ['خط colour=bleu را به color=blue اصلاح کن.', 'هیچ خط دیگری تغییر نکند.'],
    objectives: [{ type: 'file_content_matches', path: `${H}/server.conf`, equals: '# school web server\nport=8080\ncolor=blue\nlanguage=fa\n', textFa: 'فقط همان یک خط اصلاح شده باشد' }],
    hints: ['فایل را در ویرایشگر باز کن و با کلیدهای جهت به خط سوم برو.', 'هم کلمهٔ سمت چپ و هم سمت راست علامت = را درست کن.', 'nano server.conf، خط سوم را به color=blue تغییر بده، Ctrl+O، Enter، Ctrl+X'],
    explanationFa: 'بیشتر برنامه‌های لینوکس تنظیماتشان را در فایل متنی نگه می‌دارند؛ برای همین ویرایشگر متن ابزار اصلی مدیر سیستم است.',
    solutions: [[{ run: 'nano server.conf', answers: [{ edit: (t) => t.replace('colour=bleu', 'color=blue') }] }]],
  }),
  define({
    id: 'clean-guest-list', moduleId: 'm06', difficulty: 'intermediate', titleFa: 'پاک‌سازی فهرست مهمان‌ها', env: 'clean-list',
    scenarioFa: 'در فهرست مهمان‌ها خط‌های اضافی DELETE ME جا مانده است.',
    goalsFa: ['همهٔ خط‌های DELETE ME را از guests.txt حذف کن.', 'نام چهار مهمان با همان ترتیب باقی بماند.'],
    objectives: [{ type: 'file_content_matches', path: `${H}/guests.txt`, equals: 'Ali\nSara\nReza\nMina\n', textFa: 'فقط چهار نام در فایل باشد' }],
    hints: ['نانو کلیدی دارد که کل خط را می‌بُرد.', 'Ctrl+K روی هر خط اضافی؛ یا راه دیگر: grep با گزینهٔ معکوس و نوشتن در فایل تازه.', 'nano guests.txt، روی هر خط DELETE ME کلید Ctrl+K، سپس Ctrl+O، Enter، Ctrl+X'],
    explanationFa: 'راه خط فرمانی هم وجود دارد: grep -v "DELETE ME" guests.txt > new.txt و بعد mv new.txt guests.txt. هر دو درست‌اند.',
    solutions: [[{ run: 'nano guests.txt', answers: [{ edit: (t) => t.replaceAll('DELETE ME\n', '') }] }], ['grep -v "DELETE ME" guests.txt > new.txt', 'mv new.txt guests.txt']],
  }),
  /* ------------------------------------------------------------------ m07 */
  define({
    id: 'create-backup', moduleId: 'm07', difficulty: 'beginner', titleFa: 'نسخهٔ پشتیبان', env: 'backup-project',
    scenarioFa: 'پیش از تغییر دادن پروژهٔ website باید از آن پشتیبان بگیری.',
    goalsFa: ['پوشه‌ای به نام backup بساز.', 'کل پوشهٔ website را داخل backup کپی کن.', 'پروژهٔ اصلی دست‌نخورده بماند.'],
    objectives: [
      { type: 'files_equal', path: `${H}/backup/website/index.html`, other: `${H}/website/index.html`, textFa: 'فایل اصلی صفحه کپی شده باشد' },
      { type: 'files_equal', path: `${H}/backup/website/css/style.css`, other: `${H}/website/css/style.css`, textFa: 'زیرپوشه‌ها هم کپی شده باشند' },
      { type: 'file_exists', path: `${H}/website/img/logo.txt`, textFa: 'پروژهٔ اصلی باقی بماند', keep: true },
    ],
    hints: ['جابه‌جایی نه؛ کپی! و پوشه گزینهٔ ویژه می‌خواهد.', 'ساختار: cp -r پوشه backup/', 'mkdir backup و سپس cp -r website backup/'],
    explanationFa: 'چون backup از قبل وجود داشت، website با همان نام «داخل» آن کپی شد. اگر backup وجود نداشت، کپی با نام backup ساخته می‌شد.',
    solutions: [['mkdir backup', 'cp -r website backup/'], ['mkdir -p backup', 'cp -a website backup']],
  }),
  define({
    id: 'sort-downloads', moduleId: 'm07', difficulty: 'intermediate', titleFa: 'مرتب کردن دانلودها', env: 'downloads',
    scenarioFa: 'پوشهٔ Downloads شلوغ شده است: عکس، کتاب و موسیقی با هم.',
    goalsFa: ['همهٔ فایل‌های jpg را به Pictures ببر.', 'همهٔ فایل‌های pdf را به Documents ببر.', 'فایل song.mp3 همان‌جا بماند.'],
    objectives: [
      { type: 'file_exists', path: `${H}/Pictures/cat.jpg`, textFa: 'عکس‌ها در Pictures باشند' },
      { type: 'file_exists', path: `${H}/Pictures/trip.jpg`, textFa: 'هیچ عکسی جا نمانده باشد' },
      { type: 'file_not_exists', path: `${H}/Downloads/school.jpg`, textFa: 'عکس‌ها در Downloads نمانده باشند' },
      { type: 'file_exists', path: `${H}/Documents/book.pdf`, textFa: 'کتاب در Documents باشد' },
      { type: 'file_exists', path: `${H}/Documents/exam.pdf`, textFa: 'هر دو pdf منتقل شده باشند' },
      { type: 'file_exists', path: `${H}/Downloads/song.mp3`, textFa: 'song.mp3 در Downloads بماند', keep: true },
    ],
    hints: ['لازم نیست نام تک‌تک فایل‌ها را بنویسی؛ نویسهٔ جانشین کمک می‌کند.', '*.jpg یعنی همهٔ نام‌هایی که با .jpg تمام می‌شوند.', 'mv Downloads/*.jpg Pictures/ و سپس mv Downloads/*.pdf Documents/'],
    explanationFa: 'پوسته *.jpg را به نام همهٔ فایل‌های منطبق تبدیل می‌کند و mv آن‌ها را یک‌جا می‌برد.',
    solutions: [['mv Downloads/*.jpg Pictures/', 'mv Downloads/*.pdf Documents/'], ['cd Downloads', 'mv *.jpg ../Pictures', 'mv *.pdf ../Documents']],
  }),
  define({
    id: 'careful-cleanup', moduleId: 'm07', difficulty: 'intermediate', titleFa: 'پاک‌سازی با دقت', env: 'temp-files',
    scenarioFa: 'پوشهٔ work پر از فایل موقت است. یک اشتباه کوچک، فایل‌های مهم را هم پاک می‌کند!',
    goalsFa: ['همهٔ فایل‌های .tmp را حذف کن.', 'پوشهٔ old-build را با محتوایش حذف کن.', 'report.txt و template.txt باقی بمانند.'],
    objectives: [
      { type: 'file_not_exists', path: `${H}/work/a.tmp`, textFa: 'a.tmp حذف شود' },
      { type: 'file_not_exists', path: `${H}/work/cache.tmp`, textFa: 'cache.tmp حذف شود' },
      { type: 'file_not_exists', path: `${H}/work/old-build`, textFa: 'پوشهٔ old-build حذف شود' },
      { type: 'file_exists', path: `${H}/work/report.txt`, textFa: 'report.txt بماند', keep: true },
      { type: 'file_exists', path: `${H}/work/template.txt`, textFa: 'template.txt بماند', keep: true },
    ],
    hints: ['پیش از حذف، الگو را با ls امتحان کن تا ببینی دقیقاً چه چیزی انتخاب می‌شود.', 'ls *.tmp و بعد rm با همان الگو؛ برای پوشهٔ پر، حذف بازگشتی.', 'rm *.tmp و سپس rm -r old-build'],
    explanationFa: 'الگوی t* فایل template.txt را هم حذف می‌کرد. قانون طلایی: اول ls، بعد rm.',
    solutions: [['ls *.tmp', 'rm *.tmp', 'rm -r old-build'], ['find . -name "*.tmp" -delete', 'rm -rf old-build']],
  }),
  /* ------------------------------------------------------------------ m08 */
  define({
    id: 'read-the-manual', moduleId: 'm08', difficulty: 'beginner', titleFa: 'جواب در راهنماست', env: 'sizes',
    scenarioFa: 'می‌خواهی گزارش‌های پوشهٔ reports را از بزرگ به کوچک ببینی، ولی گزینه‌اش را بلد نیستی.',
    goalsFa: ['راهنمای ls را باز کن (با --help یا man).', 'گزینهٔ مرتب‌سازی بر اساس اندازه را پیدا و روی reports اجرا کن.'],
    objectives: [
      { type: 'command_executed', command: ['ls', 'man'], args: '--help|^(man )?ls$', textFa: 'راهنمای ls خوانده شود' },
      { type: 'output_matches', command: 'ls', pattern: 'march\\.txt\\s[\\s\\S]*may\\.txt\\s[\\s\\S]*january\\.txt\\s[\\s\\S]*april\\.txt\\s[\\s\\S]*february\\.txt', textFa: 'گزارش‌ها از بزرگ به کوچک فهرست شوند' },
    ],
    hints: ['در راهنما دنبال عبارت sort by file size بگرد.', 'یک حرف بزرگ است: حرف اول Size.', 'ls --help و سپس ls -S reports'],
    explanationFa: 'هدف این چالش حفظ کردن -S نیست؛ مهم این است که بلد باشی هر گزینه‌ای را خودت پیدا کنی.',
    solutions: [['ls --help', 'ls -S reports'], ['man ls', 'ls -lS reports']],
  }),
  define({
    id: 'leave-no-trace', moduleId: 'm08', difficulty: 'beginner', titleFa: 'ترمینال تمیز',
    scenarioFa: 'کارت با رایانهٔ مشترک آزمایشگاه تمام شده است و می‌خواهی آن را تمیز به نفر بعد بدهی.',
    goalsFa: ['تاریخچه را یک‌بار نگاه کن.', 'تاریخچهٔ دستورها را پاک کن.', 'در پایان صفحه را هم خالی کن.'],
    objectives: [
      { type: 'command_executed', command: 'history', args: '^$', textFa: 'تاریخچه دیده شود' },
      { type: 'command_executed', command: 'history', options: ['c'], textFa: 'تاریخچه پاک شود' },
      { type: 'command_executed', command: 'clear', textFa: 'صفحه خالی شود' },
    ],
    hints: ['صفحه و تاریخچه دو چیز جدا هستند.', 'history برای دیدن، همان دستور با گزینهٔ clear برای پاک کردن.', 'history و سپس history -c و سپس clear'],
    explanationFa: 'clear فقط نمایش را پاک می‌کند. اگر فقط clear می‌زدی، نفر بعد با کلید بالا دستورهایت را می‌دید.',
    solutions: [['history', 'history -c', 'clear']],
  }),
  define({
    id: 'command-types', moduleId: 'm08', difficulty: 'intermediate', titleFa: 'سه نوع دستور',
    scenarioFa: 'cd، mkdir و ll هر سه کار می‌کنند، ولی از یک جنس نیستند.',
    goalsFa: ['نوع هر سه را بپرس.', 'نام آن را که «داخل پوسته» (builtin) است در فایل builtin.txt بنویس.'],
    objectives: [
      { type: 'output_matches', command: 'type', pattern: 'mkdir is /', textFa: 'نوع mkdir بررسی شود' },
      { type: 'output_matches', command: 'type', pattern: 'll is aliased', textFa: 'نوع ll بررسی شود' },
      { type: 'file_content_matches', path: `${H}/builtin.txt`, equals: 'cd', textFa: 'جواب درست در builtin.txt باشد' },
    ],
    hints: ['دستوری که «نوع» را می‌گوید.', 'type چند نام را با هم می‌پذیرد. جواب را با echo و > بنویس.', 'type cd mkdir ll و سپس echo cd > builtin.txt'],
    explanationFa: 'mkdir یک فایل برنامه در /bin است، ll نام کوتاهی برای ls -alF است و cd بخشی از خود پوسته است.',
    solutions: [['type cd mkdir ll', 'echo cd > builtin.txt']],
  }),
  /* ------------------------------------------------------------------ m09 */
  define({
    id: 'become-admin', moduleId: 'm09', difficulty: 'intermediate', titleFa: 'مدیر سیستم شو',
    scenarioFa: 'این رایانه تازه نصب شده و کاربر root هنوز رمز ندارد. (رمز فرضی خودت: student)',
    goalsFa: ['برای root یک رمز فرضی تعیین کن.', 'با su به root برو و هویتت را بررسی کن.', 'به کاربر عادی برگرد.'],
    objectives: [
      { type: 'user_exists', user: 'root', password: true, textFa: 'root رمز داشته باشد' },
      { type: 'command_executed', command: 'whoami', user: 'root', textFa: 'whoami با کاربر root اجرا شود' },
      { type: 'session_exited', textFa: 'از نشست root خارج شوی' },
      { type: 'current_user_matches', user: 'student', textFa: 'در پایان کاربر student باشی', keep: true },
    ],
    hints: ['چهار گام: تعیین رمز، رفتن، بررسی، برگشتن.', 'sudo passwd root، su root، whoami، exit', 'sudo passwd root (رمز خودت و دو بار رمز تازه) و سپس su root و سپس whoami و سپس exit'],
    explanationFa: 'این روش برای تمرین کتاب درسی است. در اوبونتوی واقعی معمولاً رمز root را فعال نمی‌کنند و هر کار مدیریتی را با sudo انجام می‌دهند.',
    solutions: [[{ run: 'sudo passwd root', answers: ['student', 'abc123', 'abc123'] }, { run: 'su root', answers: ['abc123'] }, 'whoami', 'exit']],
  }),
  define({
    id: 'private-file', moduleId: 'm09', difficulty: 'beginner', titleFa: 'دفتر خاطرات خصوصی', env: 'diary',
    scenarioFa: 'همهٔ کاربران این رایانه می‌توانند diary.txt تو را بخوانند!',
    goalsFa: ['کاری کن که فقط خودت بتوانی diary.txt را بخوانی و بنویسی.', 'دسترسی public.txt عوض نشود.'],
    objectives: [
      { type: 'permissions_match', path: `${H}/diary.txt`, mode: 0o600, textFa: 'فقط مالک: خواندن و نوشتن (600)' },
      { type: 'permissions_match', path: `${H}/public.txt`, mode: 0o644, textFa: 'public.txt بدون تغییر بماند', keep: true },
    ],
    hints: ['سه رقم: مالک، گروه، دیگران.', 'مالک ۴+۲؛ بقیه صفر. یا حرفی: اجازهٔ گروه و دیگران را بگیر.', 'chmod 600 diary.txt'],
    explanationFa: 'chmod go= diary.txt یا chmod go-r diary.txt هم همین نتیجه را می‌دهد. روش مهم نیست؛ نتیجه rw------- است.',
    solutions: [['chmod 600 diary.txt'], ['chmod go-r diary.txt'], ['chmod u=rw,go= diary.txt']],
  }),
  define({
    id: 'run-the-script', moduleId: 'm09', difficulty: 'intermediate', titleFa: 'اسکریپت قفل‌شده', env: 'script',
    scenarioFa: 'دوستت فایل greet.sh را فرستاده، ولی وقتی اجرایش می‌کنی Permission denied می‌گیری.',
    goalsFa: ['فقط به مالک اجازهٔ اجرا اضافه کن.', 'اسکریپت را به شکل ./greet.sh اجرا کن.'],
    objectives: [
      { type: 'permissions_match', path: `${H}/greet.sh`, mode: 0o744, textFa: 'فقط اجازهٔ اجرای مالک اضافه شده باشد (744)' },
      { type: 'output_matches', command: './greet.sh', pattern: 'your script works', textFa: 'اسکریپت مستقیم اجرا شود' },
    ],
    hints: ['ls -l نشان می‌دهد x وجود ندارد.', 'u یعنی مالک و x یعنی اجرا.', 'chmod u+x greet.sh و سپس ./greet.sh'],
    explanationFa: 'روش حرفی فقط همان یک اجازه را اضافه می‌کند. ./ به پوسته می‌گوید برنامه در همین پوشه است، چون پوشهٔ جاری در PATH نیست.',
    solutions: [['chmod u+x greet.sh', './greet.sh'], ['chmod 744 greet.sh', './greet.sh']],
  }),
  define({
    id: 'new-classmate', moduleId: 'm09', difficulty: 'advanced', titleFa: 'حساب برای هم‌کلاسی تازه',
    scenarioFa: 'هنرجوی تازه‌ای به نام maryam آمده و باید بتواند وارد سیستم شود. (رمز فرضی خودت: student)',
    goalsFa: ['کاربر maryam را با پوشهٔ خانه بساز.', 'برایش یک رمز فرضی تعیین کن.', 'مطمئن شو حساب درست ساخته شده است (با id).'],
    objectives: [
      { type: 'user_exists', user: 'maryam', home: true, textFa: 'کاربر maryam با پوشهٔ خانه' },
      { type: 'user_exists', user: 'maryam', password: true, textFa: 'رمز برای maryam' },
      { type: 'command_executed', command: ['id', 'groups'], args: 'maryam', textFa: 'حساب بررسی شود' },
    ],
    hints: ['ساخت کاربر و تعیین رمز دو کار جدا و هر دو مدیریتی‌اند.', 'sudo useradd -m نام و سپس sudo passwd نام', 'sudo useradd -m maryam و سپس sudo passwd maryam و سپس id maryam'],
    explanationFa: 'تا وقتی رمز تعیین نشود حساب قفل است. اگر -m را فراموش کنی، کاربر پوشهٔ خانه ندارد.',
    solutions: [[{ run: 'sudo useradd -m maryam', answers: ['student'] }, { run: 'sudo passwd maryam', answers: ['pass1', 'pass1'] }, 'id maryam']],
  }),
  define({
    id: 'team-folder', moduleId: 'm09', difficulty: 'advanced', titleFa: 'پوشهٔ مشترک گروه', env: 'shared-folder',
    scenarioFa: 'تیم پروژه یک پوشهٔ مشترک می‌خواهد که فقط اعضای گروه به آن دسترسی داشته باشند.',
    goalsFa: ['گروه project را بساز و student را عضو آن کن.', 'پوشهٔ /opt/project را بساز.', 'گروه پوشه را project و دسترسی آن را 770 کن.'],
    objectives: [
      { type: 'group_member', user: 'student', group: 'project', textFa: 'student عضو گروه project باشد' },
      { type: 'owner_matches', path: '/opt/project', group: 'project', textFa: 'گروه پوشه project باشد' },
      { type: 'permissions_match', path: '/opt/project', mode: 0o770, textFa: 'دسترسی پوشه 770 باشد' },
      { type: 'group_member', user: 'student', group: 'sudo', textFa: 'student از گروه sudo خارج نشود', keep: true },
    ],
    hints: ['پنج دستور مدیریتی: گروه، عضویت، پوشه، گروه پوشه، دسترسی.', 'برای عضویت حتماً -aG بنویس، نه فقط -G.', 'sudo groupadd project، sudo usermod -aG project student، sudo mkdir /opt/project، sudo chgrp project /opt/project، sudo chmod 770 /opt/project'],
    explanationFa: 'اگر -a را جا می‌انداختی، student از گروه sudo خارج می‌شد و دیگر نمی‌توانست کار مدیریتی کند؛ یکی از دردسرسازترین اشتباه‌های واقعی!',
    solutions: [[{ run: 'sudo groupadd project', answers: ['student'] }, 'sudo usermod -aG project student', 'sudo mkdir /opt/project', 'sudo chgrp project /opt/project', 'sudo chmod 770 /opt/project']],
  }),
  define({
    id: 'locked-folder', moduleId: 'm09', difficulty: 'intermediate', titleFa: 'در قفل‌شده', env: 'locked-folder',
    scenarioFa: 'پوشهٔ locked مال خودت است، ولی حتی خودت هم نمی‌توانی واردش شوی.',
    goalsFa: ['دسترسی پوشه را طوری درست کن که فقط خودت بتوانی از آن استفاده کنی (700).', 'پیام داخل آن را بخوان.'],
    objectives: [
      { type: 'permissions_match', path: `${H}/locked`, mode: 0o700, textFa: 'دسترسی پوشه 700 باشد' },
      { type: 'output_matches', pattern: 'door code is 4482', textFa: 'پیام خوانده شود' },
    ],
    hints: ['ls -ld locked دسترسی خود پوشه را نشان می‌دهد. مالک همیشه می‌تواند دسترسی را عوض کند.', 'برای پوشه، x یعنی اجازهٔ ورود.', 'chmod 700 locked و سپس cat locked/message.txt'],
    explanationFa: 'برای پوشه، r یعنی دیدن فهرست، w یعنی ساخت و حذف داخل آن و x یعنی اجازهٔ ورود. بدون x حتی cat هم به فایل نمی‌رسد.',
    solutions: [['chmod 700 locked', 'cat locked/message.txt'], ['chmod u+rwx locked', 'cd locked', 'cat message.txt']],
  }),
  /* ------------------------------------------------------------------ m10 */
  define({
    id: 'missing-file', moduleId: 'm10', difficulty: 'beginner', titleFa: 'فایل گم‌شده', env: 'missing-file',
    scenarioFa: 'فایل project-final.txt را جایی در پوشه‌های تودرتو ذخیره کرده‌ای و یادت نیست کجا.',
    goalsFa: ['فایل را پیدا کن.', 'یک کپی از آن در پوشهٔ خانه بگذار.'],
    objectives: [
      { type: 'files_equal', path: `${H}/project-final.txt`, other: `${H}/Documents/term2/network/lab/project-final.txt`, textFa: 'کپی فایل در پوشهٔ خانه باشد' },
    ],
    hints: ['لازم نیست تک‌تک پوشه‌ها را بگردی؛ ابزار جست‌وجوی فایل داری.', 'find . -name نام‌فایل مسیر را می‌دهد؛ بعد cp مسیر . (نقطه یعنی همین‌جا).', 'find . -name project-final.txt و سپس cp Documents/term2/network/lab/project-final.txt .'],
    explanationFa: 'نقطه در پایان cp یعنی «در پوشهٔ جاری». با -exec می‌شود پیدا کردن و کپی را در یک دستور هم انجام داد.',
    solutions: [['find . -name project-final.txt', 'cp Documents/term2/network/lab/project-final.txt .'], ['cd Documents/term2/network/lab', 'cp project-final.txt ~']],
  }),
  define({
    id: 'student-records', moduleId: 'm10', difficulty: 'intermediate', titleFa: 'تحلیل کارنامه', env: 'records',
    scenarioFa: 'فایل records.csv اطلاعات ساختگی هنرجویان است. مدیر می‌خواهد بداند چند نفر در رشتهٔ Network هستند.',
    goalsFa: ['خط‌های رشتهٔ Network را پیدا کن.', 'تعدادشان را بشمار و فقط عدد را در count.txt بنویس.'],
    objectives: [
      { type: 'command_executed', command: 'grep', textFa: 'از grep برای پیدا کردن استفاده شود' },
      { type: 'file_content_matches', path: `${H}/count.txt`, pattern: '^\\s*4\\s*$', textFa: 'عدد درست در count.txt باشد' },
    ],
    hints: ['grep هم پیدا می‌کند و هم می‌تواند بشمارد.', 'گزینهٔ -c یا پایپ به wc -l؛ خروجی را با > در فایل بفرست.', 'grep -c Network records.csv > count.txt'],
    explanationFa: 'خروجی عددی مستقیم به فایل رفت. این کار با هزار هنرجو هم همان‌قدر سریع است.',
    solutions: [['grep -c Network records.csv > count.txt'], ['grep Network records.csv | wc -l > count.txt'], ['grep Network records.csv', 'echo 4 > count.txt']],
  }),
  define({
    id: 'failed-logins', moduleId: 'm10', difficulty: 'intermediate', titleFa: 'ورودهای ناموفق', env: 'auth-log',
    scenarioFa: 'کسی سعی کرده وارد سرور شود. گزارش ورودها در logs/auth.log است.',
    goalsFa: ['همهٔ خط‌های Failed را در فایل failed.txt ذخیره کن.', 'فقط سه خط آخر گزارش اصلی را هم روی صفحه ببین.'],
    objectives: [
      { type: 'file_content_matches', path: `${H}/failed.txt`, equals: AUTH_LOG.split('\n').filter((l) => l.includes('Failed')).join('\n'), textFa: 'failed.txt فقط و همهٔ خط‌های Failed را داشته باشد' },
      { type: 'output_matches', command: 'tail', pattern: '^([^\\n]*\\n){3}$', whole: true, textFa: 'سه خط آخر گزارش نمایش داده شود' },
    ],
    hints: ['یک ابزار برای جست‌وجوی متن و یکی برای انتهای فایل.', 'grep … > failed.txt و tail با -n.', 'grep Failed logs/auth.log > failed.txt و سپس tail -n 3 logs/auth.log'],
    explanationFa: 'بررسی گزارش ورودها از کارهای روزانهٔ مدیر شبکه است. نشانی 192.168.1.77 که بارها تکرار شده، مشکوک است.',
    solutions: [['grep Failed logs/auth.log > failed.txt', 'tail -n 3 logs/auth.log']],
  }),
  define({
    id: 'top-three', moduleId: 'm10', difficulty: 'advanced', titleFa: 'سه نفر برتر', env: 'records',
    scenarioFa: 'باید از records.csv سه نمرهٔ برتر را برای تابلوی افتخار جدا کنی. نمره ستون چهارم است.',
    goalsFa: ['خط‌ها را بر اساس نمره از زیاد به کم مرتب کن.', 'سه خط اول را در top.txt بنویس.'],
    objectives: [
      { type: 'file_content_matches', path: `${H}/top.txt`, pattern: '^10[28],[^\\n]*,20\\n10[28],[^\\n]*,20\\n106,[^\\n]*,19\\s*$(?![\\s\\S]*\\S)', textFa: 'سه نفر برتر به ترتیب در top.txt باشند' },
      { type: 'command_executed', command: 'sort', textFa: 'از sort استفاده شود' },
    ],
    hints: ['مرتب‌سازی باید عددی، برعکس و بر اساس ستون چهارم باشد.', 'sort -t, برای جداکننده، -k4 برای ستون، -n عددی و -r برعکس؛ بعد head.', 'sort -t, -k4 -n -r records.csv | head -n 3 > top.txt'],
    explanationFa: 'سه ابزار ساده (sort، head و >) با هم یک گزارش ساختند. سرستون فایل چون عدد نیست، صفر حساب می‌شود و به انتها می‌رود.',
    solutions: [['sort -t, -k4 -n -r records.csv | head -n 3 > top.txt'], ['sort -t, -k4nr records.csv | head -3 > top.txt']],
  }),
  /* ------------------------------------------------------------------ m11 */
  define({
    id: 'unique-emails', moduleId: 'm11', difficulty: 'intermediate', titleFa: 'ایمیل‌های تکراری', env: 'duplicates',
    scenarioFa: 'در فهرست خبرنامه بعضی ایمیل‌ها چند بار آمده‌اند و هنرجوها پیام تکراری می‌گیرند.',
    goalsFa: ['فهرست بدون تکرار و مرتب را در unique.txt بنویس.', 'فایل اصلی emails.txt تغییر نکند.'],
    objectives: [
      { type: 'file_content_matches', path: `${H}/unique.txt`, equals: 'ali@school.example\nmina@school.example\nreza@school.example\nsara@school.example\n', textFa: 'چهار ایمیل یکتا و مرتب' },
      { type: 'file_content_matches', path: `${H}/emails.txt`, pattern: 'reza@school\\.example\\nsara@school\\.example\\s*$', textFa: 'فایل اصلی دست‌نخورده بماند', keep: true },
    ],
    hints: ['uniq فقط تکراری‌های کنار هم را می‌بیند.', 'اول sort، بعد uniq، بعد نوشتن در فایل.', 'sort emails.txt | uniq > unique.txt'],
    explanationFa: 'sort -u emails.txt > unique.txt هم همین کار را می‌کند. ترتیب در خط لوله مهم است: uniq پیش از sort نتیجهٔ درست نمی‌داد.',
    solutions: [['sort emails.txt | uniq > unique.txt'], ['sort -u emails.txt > unique.txt']],
  }),
  define({
    id: 'bind-the-book', moduleId: 'm11', difficulty: 'beginner', titleFa: 'صحافی کتاب', env: 'chapters',
    scenarioFa: 'سه فصل کتاب در سه فایل جداست و باید یک فایل شود.',
    goalsFa: ['سه فصل را به ترتیب در book.txt کنار هم بگذار.', 'خط The End را به انتهای کتاب اضافه کن.'],
    objectives: [{ type: 'file_content_matches', path: `${H}/book.txt`, equals: 'Chapter 1: Terminal\nChapter 2: Files\nChapter 3: Users\nThe End\n', textFa: 'سه فصل و خط پایانی به ترتیب در book.txt' }],
    hints: ['cat می‌تواند چند فایل را پشت سر هم چاپ کند.', 'اول > برای ساختن، بعد >> برای اضافه کردن.', 'cat ch1.txt ch2.txt ch3.txt > book.txt و سپس echo "The End" >> book.txt'],
    explanationFa: 'نام cat از concatenate (به هم چسباندن) آمده است. اگر خط آخر را با > می‌نوشتی، کل کتاب پاک می‌شد!',
    solutions: [['cat ch1.txt ch2.txt ch3.txt > book.txt', 'echo "The End" >> book.txt'], ['cat ch*.txt > book.txt', 'echo The End >> book.txt']],
  }),
  define({
    id: 'count-accounts', moduleId: 'm11', difficulty: 'intermediate', titleFa: 'چند نفر واقعی؟',
    scenarioFa: 'فایل /etc/passwd همهٔ حساب‌ها را دارد، ولی بیشترشان مال سرویس‌ها هستند. حساب‌هایی که پوستهٔ bash دارند مال آدم‌ها هستند.',
    goalsFa: ['نام کاربرانی را که پوسته‌شان bash است (فقط نام، نه کل خط) در humans.txt بنویس.'],
    objectives: [{ type: 'file_content_matches', path: `${H}/humans.txt`, equals: 'root\nstudent\n', textFa: 'humans.txt فقط نام root و student را داشته باشد' }],
    hints: ['اول خط‌های bash را پیدا کن، بعد ستون اول را جدا کن.', 'جداکنندهٔ ستون‌ها در این فایل : است؛ cut -d: -f1', 'grep bash /etc/passwd | cut -d: -f1 > humans.txt'],
    explanationFa: 'cut ستون دلخواه را جدا می‌کند. با همین سه ابزار می‌شود از بیشتر فایل‌های سیستمی گزارش گرفت.',
    solutions: [['grep bash /etc/passwd | cut -d: -f1 > humans.txt']],
  }),
  define({
    id: 'permanent-alias', moduleId: 'm11', difficulty: 'advanced', titleFa: 'نام کوتاه ماندگار',
    scenarioFa: 'هر بار که ترمینال را باز می‌کنی، alias‌هایت از بین رفته‌اند.',
    goalsFa: ["نام کوتاه c را برای clear در فایل ‎~/.bashrc ثبت کن: alias c='clear'", 'بدون باز کردن ترمینال تازه، آن را در همین نشست فعال کن.', 'تنظیمات قبلی فایل از بین نرود.'],
    objectives: [
      { type: 'file_content_matches', path: `${H}/.bashrc`, pattern: '^\\s*alias c=[\'"]?clear[\'"]?\\s*$', textFa: 'alias در .bashrc ثبت شود' },
      { type: 'alias_defined', name: 'c', pattern: '^clear$', textFa: 'alias در همین نشست فعال باشد' },
      { type: 'file_content_matches', path: `${H}/.bashrc`, pattern: "alias ll=", textFa: 'تنظیمات قبلی باقی بماند', keep: true },
    ],
    hints: ['فایل .bashrc هنگام باز شدن هر پوسته خوانده می‌شود.', 'با >> یا نانو خط را اضافه کن و با source فایل را دوباره بخوان.', 'echo "alias c=\'clear\'" >> ~/.bashrc و سپس source ~/.bashrc'],
    explanationFa: 'source فایل را در همین پوسته اجرا می‌کند. اگر با bash ~/.bashrc اجرا می‌کردی، تغییرها در پوستهٔ جدا می‌ماند و از بین می‌رفت.',
    solutions: [[`echo "alias c='clear'" >> ~/.bashrc`, 'source ~/.bashrc'], [{ run: 'nano .bashrc', answers: [{ edit: (t) => `${t}alias c='clear'\n` }] }, 'source .bashrc']],
  }),
  /* ------------------------------------------------------------------ m12 */
  define({
    id: 'runaway-process', moduleId: 'm12', difficulty: 'intermediate', titleFa: 'برنامهٔ سرکش', env: 'runaway',
    scenarioFa: 'رایانه کند شده است. یک برنامه پردازنده را گرفته و به درخواست معمولی هم گوش نمی‌دهد.',
    goalsFa: ['پرمصرف‌ترین فرایند را پیدا کن و به آن پایان بده.', 'پخش‌کنندهٔ موسیقی (music-player) همچنان اجرا شود.'],
    objectives: [
      { type: 'command_executed', command: ['ps', 'top'], textFa: 'فرایندها بررسی شوند' },
      { type: 'process_absent', name: 'miner', textFa: 'فرایند پرمصرف پایان یابد' },
    ],
    hints: ['ستون %CPU را در فهرست کامل فرایندها ببین.', 'kill معمولی فقط درخواست است؛ سیگنال ۹ اجباری است.', 'ps aux و سپس kill -9 2877'],
    explanationFa: 'سیگنال پیش‌فرض (TERM) به برنامه فرصت تمیز بستن می‌دهد و برنامه می‌تواند آن را نادیده بگیرد. KILL (شمارهٔ ۹) قابل نادیده گرفتن نیست؛ برای همین آخرین راه است.',
    solutions: [['ps aux', 'kill 2877', 'kill -9 2877'], ['top', 'killall -9 miner']],
  }),
  define({
    id: 'full-disk', moduleId: 'm12', difficulty: 'advanced', titleFa: 'دیسک پر شده', env: 'full-disk',
    scenarioFa: 'فضای پوشهٔ خانه‌ات تمام شده، ولی فایل بزرگی نمی‌بینی. شاید جایی مخفی باشد!',
    goalsFa: ['پیدا کن چه چیزی فضا را گرفته است (du کمک می‌کند).', 'حجم پوشهٔ خانه را به زیر ۱۰۰ کیلوبایت برسان.', 'Documents و Pictures دست‌نخورده بمانند.'],
    objectives: [
      { type: 'home_smaller_than', bytes: 100 * 1024, textFa: 'حجم خانه کمتر از ۱۰۰ کیلوبایت باشد' },
      { type: 'command_executed', command: ['du', 'ls', 'find'], textFa: 'حجم‌ها بررسی شوند' },
      { type: 'file_exists', path: `${H}/Documents/thesis.txt`, textFa: 'thesis.txt باقی بماند', keep: true },
      { type: 'file_exists', path: `${H}/Pictures/family.txt`, textFa: 'family.txt باقی بماند', keep: true },
    ],
    hints: ['du پوشه‌های مخفی را هم حساب می‌کند.', 'du -h را اجرا کن و بزرگ‌ترین عدد را دنبال کن؛ پوشهٔ مقصر با نقطه شروع می‌شود.', 'du -h و سپس rm -r .cache/browser'],
    explanationFa: 'پوشهٔ ‎.cache داده‌های موقتی برنامه‌ها را نگه می‌دارد و معمولاً حذفش بی‌خطر است. du -sh .[!.]* * همه را با هم مقایسه می‌کند.',
    solutions: [['du -h', 'rm -r .cache/browser'], ['du -sh .cache', 'rm -rf .cache']],
  }),
  /* ------------------------------------------------------------------ m13 */
  define({
    id: 'network-down', moduleId: 'm13', difficulty: 'intermediate', titleFa: 'شبکه قطع است!', env: 'network-down',
    scenarioFa: 'این رایانه به هیچ‌جا وصل نمی‌شود. کابل سالم است؛ مشکل در خود سیستم است. (رمز فرضی: student)',
    goalsFa: ['وضعیت کارت شبکه را بررسی کن.', 'مشکل را برطرف کن.', 'با ping به server.lab ثابت کن که درست شده است.'],
    objectives: [
      { type: 'command_executed', command: 'ip', args: '^a|^l|addr|link', textFa: 'وضعیت کارت شبکه بررسی شود' },
      { type: 'interface_up', name: 'eth0', textFa: 'کارت eth0 روشن باشد' },
      { type: 'output_matches', command: 'ping', pattern: 'server\\.lab[\\s\\S]*, 0% packet loss', textFa: 'server.lab پاسخ دهد' },
    ],
    hints: ['در خروجی ip addr به کلمهٔ state در خط eth0 نگاه کن.', 'روشن کردن کارت: ip link set کارت up؛ و این کار مدیریتی است.', 'ip addr و سپس sudo ip link set eth0 up و سپس ping -c 2 server.lab'],
    explanationFa: 'عیب‌یابی شبکه همیشه از نزدیک‌ترین نقطه شروع می‌شود: اول کارت خودت، بعد دروازه، بعد مقصد.',
    solutions: [['ip addr', { run: 'sudo ip link set eth0 up', answers: ['student'] }, 'ping -c 2 server.lab']],
  }),
  define({
    id: 'dead-host', moduleId: 'm13', difficulty: 'intermediate', titleFa: 'کدام رایانه خاموش است؟', env: 'dead-host',
    scenarioFa: 'یکی از سه رایانهٔ pc1.lab، pc2.lab و pc3.lab خاموش شده است.',
    goalsFa: ['با ping هر سه را بررسی کن.', 'نام کامل رایانهٔ خاموش را در offline.txt بنویس.'],
    objectives: [
      { type: 'command_executed', command: 'ping', args: 'pc2\\.lab', anyExit: true, textFa: 'رایانه‌ها با ping بررسی شوند' },
      { type: 'file_content_matches', path: `${H}/offline.txt`, equals: 'pc2.lab', textFa: 'نام رایانهٔ خاموش در offline.txt باشد' },
    ],
    hints: ['برای هرکدام فقط یکی دو پیام بفرست.', 'ping -c 2 نام؛ دنبال 100% packet loss بگرد.', 'ping -c 1 pc1.lab و سپس ping -c 1 pc2.lab و سپس ping -c 1 pc3.lab و سپس echo pc2.lab > offline.txt'],
    explanationFa: 'Destination Host Unreachable یعنی نام پیدا شد و نشانی درست است، ولی آن رایانه جواب نمی‌دهد.',
    solutions: [['ping -c 1 pc1.lab', 'ping -c 1 pc2.lab', 'ping -c 1 pc3.lab', 'echo pc2.lab > offline.txt']],
  }),
  define({
    id: 'name-a-host', moduleId: 'm13', difficulty: 'advanced', titleFa: 'نام‌گذاری یک رایانه',
    scenarioFa: 'همه نشانی 192.168.1.20 را فراموش می‌کنند. می‌خواهی این رایانه آن را با نام teacher-pc بشناسد. (رمز فرضی: student)',
    goalsFa: ['خط مناسب را به فایل /etc/hosts اضافه کن.', 'با ping teacher-pc آن را آزمایش کن.', 'خط localhost پاک نشود.'],
    objectives: [
      { type: 'file_content_matches', path: '/etc/hosts', pattern: '^192\\.168\\.1\\.20\\s+.*\\bteacher-pc\\b', textFa: 'نام teacher-pc در /etc/hosts ثبت شود' },
      { type: 'output_matches', command: 'ping', pattern: 'PING teacher-pc \\(192\\.168\\.1\\.20\\)', textFa: 'ping با نام تازه کار کند' },
      { type: 'file_content_matches', path: '/etc/hosts', pattern: '^127\\.0\\.0\\.1 localhost', textFa: 'خط localhost باقی بماند', keep: true },
    ],
    hints: ['هر خط این فایل: نشانی، فاصله، نام. فایل مال root است.', 'sudo nano /etc/hosts؛ یا echo … | sudo tee -a /etc/hosts', 'echo "192.168.1.20 teacher-pc" | sudo tee -a /etc/hosts و سپس ping -c 1 teacher-pc'],
    explanationFa: 'لینوکس پیش از DNS به /etc/hosts نگاه می‌کند. sudo echo … >> /etc/hosts کار نمی‌کرد، چون باز کردن فایل با >> کار پوستهٔ خودت است.',
    solutions: [[{ run: 'echo "192.168.1.20 teacher-pc" | sudo tee -a /etc/hosts', answers: ['student'] }, 'ping -c 1 teacher-pc'], [{ run: 'sudo nano /etc/hosts', answers: ['student', { edit: (t) => `${t}192.168.1.20 teacher-pc\n` }] }, 'ping -c 1 teacher-pc']],
  }),
  /* ------------------------------------------------------------------ m14 */
  define({
    id: 'publish-website', moduleId: 'm14', difficulty: 'advanced', titleFa: 'انتشار وب‌سایت', env: 'website',
    scenarioFa: 'سایت هنرستان در پوشهٔ site آماده است و باید در پوشهٔ سرور وب قرار بگیرد. (رمز فرضی: student)',
    goalsFa: ['فایل‌های site را در /var/www/school قرار بده.', 'مالک پوشه و فایل‌ها www-data باشد.', 'فایل index.html برای همه خواندنی باشد (644).'],
    objectives: [
      { type: 'files_equal', path: '/var/www/school/index.html', other: `${H}/site/index.html`, textFa: 'index.html منتشر شده باشد' },
      { type: 'files_equal', path: '/var/www/school/about.html', other: `${H}/site/about.html`, textFa: 'about.html منتشر شده باشد' },
      { type: 'owner_matches', path: '/var/www/school/index.html', owner: 'www-data', textFa: 'مالک فایل‌ها www-data باشد' },
      { type: 'permissions_match', path: '/var/www/school/index.html', mode: 0o644, textFa: 'دسترسی 644 باشد' },
    ],
    hints: ['پوشهٔ /var/www مال root است؛ کپی و تغییر مالک هر دو مدیریتی‌اند.', 'sudo cp -r … و sudo chown -R …', 'sudo cp -r site /var/www/school و سپس sudo chown -R www-data /var/www/school'],
    explanationFa: 'سرویس وب با کاربر www-data کار می‌کند؛ اگر مالک یا دسترسی درست نباشد، بازدیدکننده خطای 403 می‌بیند.',
    solutions: [[{ run: 'sudo cp -r site /var/www/school', answers: ['student'] }, 'sudo chown -R www-data /var/www/school']],
  }),
  define({
    id: 'backup-automation', moduleId: 'm14', difficulty: 'advanced', titleFa: 'پشتیبان‌گیر خودکار', env: 'backup-script',
    scenarioFa: 'هر روز باید از Documents پشتیبان بگیری. وقت آن است که رایانه این کار را بکند.',
    goalsFa: ['اسکریپت save.sh را بنویس که پوشهٔ saved را بسازد، Documents را در آن کپی کند و پیام Backup done چاپ کند.', 'اسکریپت را اجرایی کن.', 'آن را اجرا کن.'],
    objectives: [
      { type: 'permissions_match', path: `${H}/save.sh`, mode: 0o744, textFa: 'save.sh برای مالک اجرایی باشد (744)' },
      { type: 'output_matches', command: './save.sh', pattern: 'Backup done', textFa: 'پیام Backup done از اسکریپت چاپ شود' },
      { type: 'files_equal', path: `${H}/saved/Documents/plan.txt`, other: `${H}/Documents/plan.txt`, textFa: 'پشتیبان ساخته شده باشد' },
    ],
    hints: ['اسکریپت همان دستورهای همیشگی است، هر کدام در یک خط.', 'mkdir -p saved، بعد cp -r Documents saved، بعد echo؛ سپس chmod u+x.', 'nano save.sh (خط‌ها: mkdir -p saved ، cp -r Documents saved ، echo Backup done) و سپس chmod u+x save.sh و سپس ./save.sh'],
    explanationFa: 'چون از mkdir -p استفاده کردی، اسکریپت بار دوم هم بدون خطا اجرا می‌شود. اسکریپت خوب باید چندبار قابل اجرا باشد.',
    solutions: [[{ run: 'nano save.sh', answers: [{ text: '#!/bin/bash\nmkdir -p saved\ncp -r Documents saved\necho "Backup done"\n' }] }, 'chmod u+x save.sh', './save.sh']],
  }),
  define({
    id: 'final-school-project', moduleId: 'm14', difficulty: 'advanced', titleFa: 'پروژهٔ نهایی: مدیر سایت مدرسه', env: 'final-project',
    scenarioFa: 'امروز تو مدیر رایانهٔ سایت مدرسه‌ای. فایل‌های تازه در پوشهٔ inbox رسیده‌اند. (رمز فرضی: student)',
    goalsFa: [
      'پوشه‌های office/lists و office/backup را بساز.',
      'هنرجویان رشتهٔ Programming را از inbox/students.csv در office/lists/programming.txt بنویس.',
      'کل inbox/students.csv را در office/backup کپی کن و دسترسی کپی را 600 کن.',
      'فایل junk.tmp را از inbox حذف کن.',
      'کاربر operator را با پوشهٔ خانه بساز.',
      'با نانو فایل office/report.txt را بنویس که نام رایانه (linux-lab) در آن باشد.',
    ],
    objectives: [
      { type: 'file_content_matches', path: `${H}/office/lists/programming.txt`, equals: RECORDS.split('\n').filter((l) => l.includes('Programming')).join('\n'), textFa: 'فهرست Programming درست باشد' },
      { type: 'files_equal', path: `${H}/office/backup/students.csv`, other: `${H}/inbox/students.csv`, textFa: 'پشتیبان کامل باشد' },
      { type: 'permissions_match', path: `${H}/office/backup/students.csv`, mode: 0o600, textFa: 'پشتیبان خصوصی باشد (600)' },
      { type: 'file_not_exists', path: `${H}/inbox/junk.tmp`, textFa: 'junk.tmp حذف شود' },
      { type: 'user_exists', user: 'operator', home: true, textFa: 'کاربر operator ساخته شود' },
      { type: 'file_content_matches', path: `${H}/office/report.txt`, pattern: 'linux-lab', textFa: 'گزارش شامل نام رایانه باشد' },
      { type: 'file_exists', path: `${H}/inbox/students.csv`, textFa: 'فایل اصلی باقی بماند', keep: true },
    ],
    hints: ['کار را گام‌به‌گام انجام بده؛ فهرست هدف‌ها بعد از هر گام به‌روز می‌شود.', 'mkdir -p، grep با >، cp، chmod، rm، sudo useradd -m، nano', 'mkdir -p office/lists office/backup ← grep Programming inbox/students.csv > office/lists/programming.txt ← cp inbox/students.csv office/backup/ ← chmod 600 office/backup/students.csv ← rm inbox/junk.tmp ← sudo useradd -m operator ← nano office/report.txt'],
    explanationFa: 'همهٔ مهارت‌های اصلی را در یک کار واقعی کنار هم گذاشتی: پوشه‌بندی، جست‌وجو، پشتیبان، دسترسی، کاربر و گزارش.',
    solutions: [[
      'mkdir -p office/lists office/backup', 'grep Programming inbox/students.csv > office/lists/programming.txt', 'cp inbox/students.csv office/backup/', 'chmod 600 office/backup/students.csv', 'rm inbox/junk.tmp',
      { run: 'sudo useradd -m operator', answers: ['student'] }, { run: 'nano office/report.txt', answers: [{ text: 'Computer: linux-lab\nAll done.\n' }] },
    ]],
  }),
  /* ------------------------------------------------------------------ m15 */
  define({
    id: 'handover', moduleId: 'm15', difficulty: 'advanced', titleFa: 'تحویل رایانه', env: 'someone-else',
    scenarioFa: 'رایانه را به هنرجوی سال بعد تحویل می‌دهی. همه‌چیز باید مستند و مرتب باشد. (رمز فرضی: student)',
    goalsFa: [
      'در handover.txt دقیقاً سه خط بنویس: خروجی whoami، سپس hostname، سپس تاریخ امروز با date +%F.',
      'نسخه‌ای از آن را در /root بگذار (کاربر عادی اجازهٔ نوشتن آن‌جا را ندارد).',
      'فایل handover.txt در خانه را فقط‌خواندنی برای همه کن (444).',
    ],
    objectives: [
      { type: 'file_content_matches', path: `${H}/handover.txt`, pattern: '^student\\nlinux-lab\\n\\d{4}-\\d{2}-\\d{2}\\s*$(?![\\s\\S]*\\S)', textFa: 'سه خط درست در handover.txt' },
      { type: 'files_equal', path: '/root/handover.txt', other: `${H}/handover.txt`, textFa: 'نسخه در /root باشد' },
      { type: 'permissions_match', path: `${H}/handover.txt`, mode: 0o444, textFa: 'فایل خانه فقط‌خواندنی باشد (444)' },
    ],
    hints: ['خروجی هر دستور را با > و >> به فایل بفرست؛ اولی از نو، بقیه افزودن.', 'برای /root از sudo cp استفاده کن. فقط‌خواندنی یعنی ۴ برای هر سه دسته.', 'whoami > handover.txt ، hostname >> handover.txt ، date +%F >> handover.txt ، sudo cp handover.txt /root/ ، chmod 444 handover.txt'],
    explanationFa: 'خروجی دستورها را مستقیم در مستند نوشتی؛ بدون احتمال غلط تایپی. این روش در گزارش‌نویسی فنی بسیار رایج است.',
    solutions: [['whoami > handover.txt', 'hostname >> handover.txt', 'date +%F >> handover.txt', { run: 'sudo cp handover.txt /root/', answers: ['student'] }, 'chmod 444 handover.txt']],
  }),
]

export const getChallenge = (id: string | null | undefined) => challenges.find((c) => c.id === id)
