import { FsError } from '../fs'
import { applyMode, octal } from '../perms'
import type { CommandDef, Ctx, Gen, VNode } from '../types'
import { checkPassword, credOf, findUser, groupsOf, hasPassword, readGroups, readUsers, removePassword, ROOT_ACCESS, setPassword, writeGroups, writeUsers, type User } from '../users'
import { attempt, issueKind, operands, own } from '../util'
import { openShell } from './session'

const VALID_NAME = /^[a-z_][a-z0-9_-]{0,31}$/
const SUDO_MINUTES = 15

/* ---------------------------------------------------------------- passwd */
function* newPassword(c: Ctx, name: string): Gen<number> {
  const failed = (first: string) => {
    c.err(`${first}\npasswd: Authentication token manipulation error\npasswd: password unchanged\n`)
    c.issue('auth', 'new-password')
    return 10
  }
  const a = yield { type: 'input', prompt: 'New password: ', secret: true }
  if (!a) return failed('No password has been supplied.')
  const b = yield { type: 'input', prompt: 'Retype new password: ', secret: true }
  if (a !== b) return failed('Sorry, passwords do not match.')
  setPassword(c.m.fs, name, a)
  c.err('passwd: password updated successfully\n')
  return 0
}

/* ------------------------------------------------------------------ sudo */
function* authenticate(c: Ctx): Gen<boolean> {
  const me = c.cred.name
  if (c.cred.uid === 0) return true
  const allowed = c.cred.groups.includes('sudo')
  const last = own(c.m.sudoStamps, me)
  if (!allowed || last === undefined || c.m.now() - last > SUDO_MINUTES * 60_000) {
    for (let tries = 1; ; tries++) {
      const typed = yield { type: 'input', prompt: `[sudo] password for ${me}: `, secret: true }
      if (typed !== null && checkPassword(c.m.fs, me, typed)) break
      if (typed === null || tries === 3) {
        c.err(typed === null ? 'sudo: a password is required\n' : `sudo: ${tries} incorrect password attempts\n`)
        c.issue('auth', 'sudo')
        return false
      }
      c.err('Sorry, try again.\n')
    }
  }
  if (!allowed) {
    c.err(`${me} is not in the sudoers file.\n`)
    c.issue('not-sudoer', me)
    return false
  }
  c.m.sudoStamps[me] = c.m.now()
  return true
}

function* runSudo(c: Ctx): Gen<number> {
  const args = [...c.args]
  let user = 'root'
  let shell: 'login' | 'shell' | null = null
  while (args[0]?.startsWith('-')) {
    const o = args.shift()!
    if (o === '-k' || o === '-K') {
      delete c.m.sudoStamps[c.cred.name]
      if (!args.length) return 0
    } else if (o === '-u' || o === '--user') {
      user = args.shift() ?? ''
      if (!findUser(c.m.fs, user)) {
        c.err(`sudo: unknown user ${user}\nsudo: error initializing audit plugin sudoers_audit\n`)
        c.issue('bad-argument', user)
        return 1
      }
    } else if (o === '-i') shell = 'login'
    else if (o === '-s') shell = 'shell'
    else if (o === '-l') {
      if (!(yield* authenticate(c))) return 1
      c.out(`User ${c.cred.name} may run the following commands on ${c.m.hostname}:\n    (ALL : ALL) ALL\n`)
      return 0
    } else if (o === '--') break
    else return c.fail(`invalid option -- '${o.replace(/^-+/, '')}'\nusage: sudo [-k] [-l] [-i | -s] [-u user] command`, 'bad-option', o)
  }
  if (!args.length && !shell) {
    c.err('usage: sudo [-k] [-l] [-i | -s] [-u user] command\n')
    c.issue('missing-operand')
    return 1
  }
  if (!(yield* authenticate(c))) return 1
  if (shell) return openShell(c, user, 'sudo', shell === 'login')
  const target = findUser(c.m.fs, user)!
  return yield* c.m.runArgv(args, {
    io: { stdin: c.stdin, out: { write: c.out, tty: c.tty }, err: { write: c.err, tty: true } },
    session: c.session,
    cred: credOf(c.m.fs, user),
    env: { PATH: c.env.PATH ?? '', LANG: c.env.LANG ?? 'en_US.UTF-8', TERM: 'xterm-256color', PWD: c.session.cwd, HOME: target.home, USER: user, LOGNAME: user, SUDO_USER: c.cred.name },
    via: 'sudo',
  })
}

/* ------------------------------------------------ chmod, chown and chgrp */
function eachTarget(c: Ctx, paths: string[], apply: (n: VNode, label: string) => void): number {
  let code = 0
  const visit = (n: VNode, label: string) => {
    apply(n, label)
    if (c.o.has('R') && n.type === 'directory') for (const ch of c.m.fs.childrenOf(n)) if (ch.type !== 'symlink') visit(ch, `${label.replace(/\/$/, '')}/${ch.name}`)
  }
  for (const p of paths) {
    let node: VNode | undefined
    if (!attempt(c, `cannot access '${p}'`, p, () => (node = c.m.fs.stat(p, c.a)))) {
      code = 1
      continue
    }
    try {
      visit(node!, p)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
      const what = c.def.name === 'chmod' ? 'changing permissions' : c.def.name === 'chown' ? 'changing ownership' : 'changing group'
      code = c.fail(`${what} of '${p}': ${e.message}`, issueKind(e.code), p)
    }
  }
  return code
}

function changeOwner(c: Ctx, spec: string, paths: string[], groupOnly: boolean): number {
  const [owner, group] = groupOnly ? ['', spec] : spec.split(':')
  const user = owner ? findUser(c.m.fs, owner) : undefined
  if (owner && !user) return c.fail(`invalid user: ‘${spec}’`, 'bad-argument', owner)
  const groups = readGroups(c.m.fs)
  // "ali:" means ali's own primary group.
  const g = group || (user && spec.endsWith(':') ? groupsOf(c.m.fs, user)[0] : undefined)
  if (g && !groups.some((x) => x.name === g)) return c.fail(`invalid group: ‘${groupOnly ? g : spec}’`, 'bad-argument', g)
  return eachTarget(c, paths, (n) => c.m.fs.chown(n, owner || undefined, g, c.a))
}

function modeOperands(c: Ctx): boolean {
  const hint = `\nTry '${c.def.name} --help' for more information.`
  if (!c.args.length) c.fail(`missing operand${hint}`, 'missing-operand')
  else if (c.args.length === 1) c.fail(`missing operand after ‘${c.args[0]}’${hint}`, 'missing-operand', c.args[0])
  return c.args.length > 1
}

/* ------------------------------------------------------ account database */
const denied = (c: Ctx, file: string) => {
  c.err(`${c.def.name}: Permission denied.\n${c.def.name}: cannot lock ${file}; try again later.\n`)
  c.issue('permission', file)
  return 1
}
const nextId = (used: number[]) => Math.max(999, ...used.filter((n) => n < 60000)) + 1

function addUser(c: Ctx): number {
  const name = c.args[0]
  if (!name) return c.fail("missing login name\nTry 'useradd --help' for more information.", 'missing-operand', undefined, 2)
  if (c.cred.uid !== 0) return denied(c, '/etc/passwd')
  if (!VALID_NAME.test(name)) return c.fail(`invalid user name '${name}': use lower-case letters, digits, - and _`, 'bad-argument', name, 3)
  const { fs } = c.m
  const users = readUsers(fs)
  if (users.some((u) => u.name === name)) return c.fail(`user '${name}' already exists`, 'exists', name, 9)
  const groups = readGroups(fs)
  if (groups.some((g) => g.name === name)) return c.fail(`group ${name} exists - if you want to add this user to that group, use -g.`, 'exists', name, 9)
  const extra = (c.o.get('G') ?? '').split(',').filter(Boolean)
  const missing = extra.find((g) => !groups.some((x) => x.name === g))
  if (missing) return c.fail(`group '${missing}' does not exist`, 'bad-argument', missing, 6)
  const uid = nextId(users.map((u) => u.uid))
  const gid = groups.some((g) => g.gid === uid) ? nextId(groups.map((g) => g.gid)) : uid
  const user: User = { name, uid, gid, comment: c.o.get('c') ?? '', home: c.o.get('d') ?? `/home/${name}`, shell: c.o.get('s') ?? '/bin/sh' }
  for (const g of groups) if (extra.includes(g.name)) g.members.push(name)
  writeGroups(fs, [...groups, { name, gid, members: [] }])
  writeUsers(fs, [...users, user])
  setPassword(fs, name, null)
  if (c.o.has('m') && !fs.peek(user.home)) {
    const node = fs.mkdir(user.home, ROOT_ACCESS, 0o750)
    fs.chown(node, name, name, ROOT_ACCESS)
    const rc = fs.write(`${user.home}/.bashrc`, "alias ll='ls -alF'\n", ROOT_ACCESS)
    fs.chown(rc, name, name, ROOT_ACCESS)
  }
  return 0
}

function deleteUser(c: Ctx): number {
  const name = c.args[0]
  if (!name) return c.fail("missing login name\nTry 'userdel --help' for more information.", 'missing-operand', undefined, 2)
  if (c.cred.uid !== 0) return denied(c, '/etc/passwd')
  const { fs } = c.m
  const user = findUser(fs, name)
  if (!user) return c.fail(`user '${name}' does not exist`, 'bad-argument', name, 6)
  if (c.m.sessions.some((s) => s.user === name) || name === 'root') return c.fail(`user ${name} is currently used by process 1344`, 'other', name, 8)
  writeUsers(fs, readUsers(fs).filter((u) => u.name !== name))
  writeGroups(fs, readGroups(fs).filter((g) => g.name !== name || g.members.some((m) => m !== name)).map((g) => ({ ...g, members: g.members.filter((m) => m !== name) })))
  removePassword(fs, name)
  if (c.o.has('r')) {
    const home = fs.peek(user.home)
    const wipe = (n: VNode) => {
      for (const ch of [...fs.childrenOf(n)]) wipe(ch)
      fs.remove(n, ROOT_ACCESS)
    }
    if (home && home.parent !== null) wipe(home)
  }
  fs.relabel('owner', name, String(user.uid))
  if (!readGroups(fs).some((g) => g.name === name)) fs.relabel('group', name, String(user.gid))
  return 0
}

function modifyUser(c: Ctx): number {
  const name = c.args[0]
  if (!name) return c.fail("missing login name\nTry 'usermod --help' for more information.", 'missing-operand', undefined, 2)
  if (c.cred.uid !== 0) return denied(c, '/etc/passwd')
  const { fs } = c.m
  const users = readUsers(fs)
  const user = users.find((u) => u.name === name)
  if (!user) return c.fail(`user '${name}' does not exist`, 'bad-argument', name, 6)
  const lists = c.o.get('G')
  if (c.o.has('a') && lists === undefined) return c.fail('-a flag is only allowed with the -G flag', 'missing-operand', '-G', 2)
  if (lists !== undefined) {
    const groups = readGroups(fs)
    const want = lists.split(',').filter(Boolean)
    const missing = want.find((g) => !groups.some((x) => x.name === g))
    if (missing) return c.fail(`group '${missing}' does not exist`, 'bad-argument', missing, 6)
    for (const g of groups) {
      const member = g.members.includes(name)
      if (want.includes(g.name) && !member) g.members.push(name)
      // Without -a the list replaces every other membership — a classic and painful mistake.
      else if (!want.includes(g.name) && member && !c.o.has('a')) g.members = g.members.filter((m) => m !== name)
    }
    writeGroups(fs, groups)
  }
  if (c.o.has('s')) user.shell = c.o.get('s')!
  if (c.o.has('c')) user.comment = c.o.get('c')!
  if (user.comment.includes(':') || user.shell.includes(':')) return c.fail('invalid field', 'bad-argument', ':', 3)
  writeUsers(fs, users)
  return 0
}

export const userCommands: CommandDef[] = [
  {
    name: 'sudo',
    summary: 'Execute a command as another user',
    usage: ['sudo [-k] [-l] [-i | -s] [-u user] command'],
    description: 'Permits a permitted user (a member of group sudo) to execute a command as root. Asks for your own password and remembers it for 15 minutes.',
    raw: true,
    options: [
      { flags: '-u USER', en: 'run command as specified user', fa: 'دستور را با کاربر گفته‌شده اجرا می‌کند، نه لزوماً root.' },
      { flags: '-i', en: 'run login shell as the target user', fa: 'یک پوستهٔ ورود کامل با کاربر ریشه باز می‌کند.' },
      { flags: '-s', en: 'run shell as the target user', fa: 'یک پوسته با کاربر ریشه در همین مسیر باز می‌کند.' },
      { flags: '-k', en: 'invalidate cached credentials', fa: 'رمز به‌خاطرسپرده‌شده را فراموش می‌کند تا دوباره بپرسد.' },
      { flags: '-l', en: "list user's privileges", fa: 'اجازه‌های کاربر فعلی را نشان می‌دهد.' },
    ],
    category: 'users',
    level: 'beginner',
    module: 'm09',
    textbook: true,
    fa: { title: 'اجرای یک دستور با دسترسی مدیر', desc: 'فقط همین یک دستور را با دسترسی کاربر ریشه اجرا می‌کند و رمز «خودت» را می‌پرسد. در اوبونتو راه رایج کارهای مدیریتی همین است، نه ورود با کاربر root.' },
    examples: [
      { cmd: 'sudo whoami', fa: 'اجرای یک دستور به نام root' },
      { cmd: 'sudo passwd root', fa: 'تعیین رمز برای کاربر ریشه' },
      { cmd: 'sudo -l', fa: 'دیدن اجازه‌های خودت' },
    ],
    mistakes: [
      { wrong: 'sudo cd /root', fa: 'cd دستور داخلی پوسته است و sudo آن را پیدا نمی‌کند. از sudo ls /root یا sudo -i استفاده کن.' },
      { wrong: 'sudo echo x > /etc/file', fa: 'علامت > را پوستهٔ خودت اجرا می‌کند، نه sudo. از sudo tee کمک بگیر.' },
    ],
    related: ['su', 'passwd', 'whoami'],
    run: runSudo,
  },
  {
    name: 'passwd',
    summary: 'Change user password',
    usage: ['passwd [options] [LOGIN]'],
    options: [
      { flags: '-l, --lock', en: 'lock the password of the named account', fa: 'رمز حساب را قفل می‌کند تا ورود با رمز ممکن نباشد.' },
      { flags: '-S, --status', en: 'report password status on the named account', fa: 'وضعیت رمز حساب: P دارد، L قفل است.' },
    ],
    category: 'users',
    level: 'beginner',
    module: 'm09',
    textbook: true,
    fa: { title: 'تغییر رمز عبور', desc: 'رمز کاربر را عوض می‌کند. کاربر عادی فقط رمز خودش را عوض می‌کند، ولی مدیر با sudo می‌تواند رمز هر کاربری را تعیین کند. هنگام نوشتن رمز چیزی روی صفحه دیده نمی‌شود.' },
    examples: [
      { cmd: 'passwd', fa: 'تغییر رمز خودت' },
      { cmd: 'sudo passwd root', fa: 'تعیین رمز کاربر ریشه' },
    ],
    mistakes: [{ wrong: 'passwd root', fa: 'بدون sudo اجازهٔ تغییر رمز کاربر دیگر را نداری.' }, { wrong: 'password', fa: 'نام دستور کوتاه‌شده است: passwd' }],
    related: ['sudo', 'su', 'useradd'],
    *run(c): Gen<number> {
      const name = c.args[0] ?? c.cred.name
      const self = c.cred.uid !== 0
      if (!findUser(c.m.fs, name)) return c.fail(`user '${name}' does not exist`, 'bad-argument', name)
      if (self && (name !== c.cred.name || c.o.has('l'))) {
        c.err(`passwd: You may not view or modify password information for ${name}.\n`)
        c.issue('permission', name)
        return 1
      }
      if (c.o.has('S')) {
        c.out(`${name} ${hasPassword(c.m.fs, name) ? 'P' : 'L'} 2026-01-01 0 99999 7 -1\n`)
        return 0
      }
      if (c.o.has('l')) {
        setPassword(c.m.fs, name, null)
        c.out('passwd: password changed.\n')
        return 0
      }
      if (self) {
        c.out(`Changing password for ${name}.\n`)
        const current = yield { type: 'input', prompt: 'Current password: ', secret: true }
        if (current === null || !checkPassword(c.m.fs, name, current)) {
          c.err('passwd: Authentication token manipulation error\npasswd: password unchanged\n')
          c.issue('auth', 'current-password')
          return 10
        }
      }
      return yield* newPassword(c, name)
    },
  },
  {
    name: 'groups',
    summary: 'Print the groups a user is in',
    usage: ['groups [USERNAME]...'],
    category: 'users',
    level: 'beginner',
    module: 'm09',
    fa: { title: 'گروه‌های کاربر', desc: 'نام گروه‌هایی را نشان می‌دهد که کاربر عضو آن‌هاست. عضویت در گروه sudo یعنی اجازهٔ کار مدیریتی.' },
    examples: [{ cmd: 'groups', fa: 'گروه‌های خودت' }, { cmd: 'groups root', fa: 'گروه‌های کاربر root' }],
    mistakes: [{ wrong: 'groups Ali', fa: 'اگر کاربر وجود نداشته باشد پیام no such user می‌گیری.' }],
    related: ['id', 'usermod', 'groupadd'],
    run: (c) => {
      if (!c.args.length) return c.out(`${c.cred.groups.join(' ')}\n`)
      let code = 0
      for (const n of c.args) {
        const u = findUser(c.m.fs, n)
        if (u) c.out(`${n} : ${groupsOf(c.m.fs, u).join(' ')}\n`)
        else code = c.fail(`‘${n}’: no such user`, 'bad-argument', n)
      }
      return code
    },
  },
  {
    name: 'chmod',
    summary: 'Change file mode bits',
    usage: ['chmod [OPTION]... MODE FILE...'],
    operand: /^-[rwxXst]+$/,
    description: 'MODE is octal (755) or symbolic: [ugoa][-+=][rwxXst], for example u+x or go-w.',
    options: [
      { flags: '-R, --recursive', en: 'change files and directories recursively', fa: 'روی پوشه و همهٔ محتوایش اعمال می‌کند.' },
      { flags: '-v, --verbose', en: 'output a diagnostic for every file processed', fa: 'برای هر فایل گزارش می‌دهد.' },
    ],
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/bin',
    fa: { title: 'تغییر سطح دسترسی', desc: 'مشخص می‌کند مالک، گروه و دیگران چه اجازه‌ای روی فایل دارند. در روش عددی: خواندن ۴، نوشتن ۲ و اجرا ۱ است و این‌ها با هم جمع می‌شوند. فقط مالک فایل یا مدیر می‌تواند دسترسی را عوض کند.' },
    examples: [
      { cmd: 'chmod 755 script.sh', fa: 'مالک همه‌کار؛ بقیه خواندن و اجرا' },
      { cmd: 'chmod 600 diary.txt', fa: 'فقط مالک بخواند و بنویسد' },
      { cmd: 'chmod u+x script.sh', fa: 'افزودن اجازهٔ اجرا برای مالک' },
    ],
    mistakes: [
      { wrong: 'chmod 777 file.txt', fa: 'به همه اجازهٔ تغییر فایل می‌دهد؛ تقریباً هیچ‌وقت کار درستی نیست.' },
      { wrong: 'chmod script.sh 755', fa: 'اول دسترسی، بعد نام فایل.' },
      { wrong: 'chmod 888 file', fa: 'هر رقم از ۰ تا ۷ است.' },
    ],
    related: ['chown', 'ls', 'stat', 'umask'],
    run: (c) => {
      if (!modeOperands(c)) return 1
      const [mode, ...paths] = c.args
      if (applyMode(0, mode!, false) === null) return c.fail(`invalid mode: ‘${mode}’\nTry 'chmod --help' for more information.`, 'bad-argument', mode)
      return eachTarget(c, paths, (n, label) => {
        const next = applyMode(n.permissions, mode!, n.type === 'directory', c.a.umask)!
        const before = n.permissions
        c.m.fs.chmod(n, next, c.a)
        if (c.o.has('v')) c.out(before === next ? `mode of '${label}' retained as ${octal(next)}\n` : `mode of '${label}' changed from ${octal(before)} to ${octal(next)}\n`)
      })
    },
  },
  {
    name: 'chown',
    summary: 'Change file owner and group',
    usage: ['chown [OPTION]... [OWNER][:[GROUP]] FILE...'],
    options: [{ flags: '-R, --recursive', en: 'operate on files and directories recursively', fa: 'روی پوشه و همهٔ محتوایش اعمال می‌کند.' }],
    root: true,
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/bin',
    fa: { title: 'تغییر مالک فایل', desc: 'مالک و در صورت نیاز گروه فایل را عوض می‌کند. تغییر مالک فقط با دسترسی مدیر ممکن است.' },
    examples: [{ cmd: 'sudo chown root notes.txt', fa: 'root مالک فایل می‌شود' }, { cmd: 'sudo chown student:student notes.txt', fa: 'تعیین مالک و گروه با هم' }],
    mistakes: [{ wrong: 'chown root notes.txt', fa: 'بدون sudo پیام Operation not permitted می‌گیری.' }],
    related: ['chgrp', 'chmod', 'ls'],
    run: (c) => (modeOperands(c) ? changeOwner(c, c.args[0]!, c.args.slice(1), false) : 1),
  },
  {
    name: 'chgrp',
    summary: 'Change group ownership',
    usage: ['chgrp [OPTION]... GROUP FILE...'],
    options: [{ flags: '-R, --recursive', en: 'operate on files and directories recursively', fa: 'روی پوشه و همهٔ محتوایش اعمال می‌کند.' }],
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/bin',
    fa: { title: 'تغییر گروه فایل', desc: 'گروه فایل را عوض می‌کند تا اعضای آن گروه دسترسی گروهی داشته باشند. کاربر عادی فقط به گروه‌هایی که عضوشان است می‌تواند تغییر دهد.' },
    examples: [{ cmd: 'sudo chgrp teachers grades.txt', fa: 'گروه teachers برای فایل' }],
    mistakes: [{ wrong: 'chgrp Teachers grades.txt', fa: 'نام گروه باید دقیق و با حروف درست باشد.' }],
    related: ['chown', 'groups', 'groupadd'],
    run: (c) => (modeOperands(c) ? changeOwner(c, c.args[0]!, c.args.slice(1), true) : 1),
  },
  {
    name: 'umask',
    summary: 'Display or set file mode mask',
    usage: ['umask [-S] [mode]'],
    options: [{ flags: '-S', en: 'make the output symbolic', fa: 'نتیجه را به شکل حرفی نشان می‌دهد.' }],
    builtin: true,
    category: 'users',
    level: 'advanced',
    module: 'm09',
    fa: { title: 'دسترسی پیش‌فرض فایل‌های تازه', desc: 'مشخص می‌کند هنگام ساخت فایل و پوشهٔ تازه کدام اجازه‌ها «برداشته» شوند. با umask 022 فایل‌ها 644 و پوشه‌ها 755 ساخته می‌شوند.' },
    examples: [{ cmd: 'umask', fa: 'نمایش مقدار فعلی' }, { cmd: 'umask 077', fa: 'از این به بعد فایل‌های تازه فقط برای خودت' }],
    mistakes: [{ wrong: 'umask 644', fa: 'umask اجازه‌ها را کم می‌کند، نه اینکه تعیین کند. برای فایل 644 باید umask 022 باشد.' }],
    related: ['chmod', 'touch'],
    run: (c) => {
      const s = c.session
      const arg = c.args[0]
      if (arg === undefined) {
        const sym = [6, 3, 0].map((sh, i) => `${'ugo'[i]}=${['r', 'w', 'x'].filter((_, k) => !((s.umask >> sh) & (4 >> k))).join('')}`).join(',')
        return c.out(c.o.has('S') ? `${sym}\n` : `${s.umask.toString(8).padStart(4, '0')}\n`)
      }
      if (!/^[0-7]{1,4}$/.test(arg)) return c.fail(`${arg}: octal number out of range`, 'bad-argument', arg)
      s.umask = parseInt(arg, 8) & 0o777
    },
  },
  {
    name: 'useradd',
    summary: 'Create a new user',
    usage: ['useradd [options] LOGIN'],
    options: [
      { flags: '-m, --create-home', en: "create the user's home directory", fa: 'پوشهٔ خانهٔ کاربر را هم می‌سازد.' },
      { flags: '-s, --shell=SHELL', en: 'login shell of the new account', fa: 'پوستهٔ پیش‌فرض کاربر؛ مثلاً /bin/bash.' },
      { flags: '-G, --groups=GROUPS', en: 'list of supplementary groups', fa: 'گروه‌های اضافی، جدا با ویرگول.' },
      { flags: '-c, --comment=TEXT', en: 'GECOS field (full name)', fa: 'نام کامل یا توضیح.' },
      { flags: '-d, --home-dir=DIR', en: 'home directory of the new account', fa: 'مسیر پوشهٔ خانه.' },
    ],
    root: true,
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/usr/sbin',
    fa: { title: 'ساخت کاربر تازه', desc: 'یک حساب کاربری می‌سازد و آن را در /etc/passwd ثبت می‌کند. با -m پوشهٔ خانه هم ساخته می‌شود. بعد از آن با passwd برایش رمز تعیین کن.' },
    examples: [{ cmd: 'sudo useradd -m -s /bin/bash sara', fa: 'کاربر sara با پوشهٔ خانه و پوستهٔ bash' }],
    mistakes: [{ wrong: 'useradd sara', fa: 'بدون sudo اجازهٔ ساخت کاربر نداری.' }, { wrong: 'sudo useradd sara', fa: 'بدون -m پوشهٔ /home/sara ساخته نمی‌شود.' }],
    related: ['userdel', 'usermod', 'passwd', 'id'],
    run: addUser,
  },
  {
    name: 'userdel',
    summary: 'Delete a user account and related files',
    usage: ['userdel [options] LOGIN'],
    options: [{ flags: '-r, --remove', en: 'remove home directory', fa: 'پوشهٔ خانه را هم حذف می‌کند.' }],
    root: true,
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/usr/sbin',
    fa: { title: 'حذف کاربر', desc: 'حساب کاربر را حذف می‌کند. بدون -r فایل‌های او باقی می‌مانند.' },
    examples: [{ cmd: 'sudo userdel -r sara', fa: 'حذف کاربر با پوشهٔ خانه' }],
    mistakes: [{ wrong: 'sudo userdel student', fa: 'کاربری را که اکنون وارد شده نمی‌شود حذف کرد.' }],
    related: ['useradd', 'usermod'],
    run: deleteUser,
  },
  {
    name: 'usermod',
    summary: 'Modify a user account',
    usage: ['usermod [options] LOGIN'],
    options: [
      { flags: '-a, --append', en: 'append the user to the -G groups without leaving others', fa: 'همراه -G: به گروه‌ها اضافه می‌کند بدون اینکه از گروه‌های قبلی خارج شود.' },
      { flags: '-G, --groups=GROUPS', en: 'new list of supplementary groups', fa: 'فهرست گروه‌های اضافی.' },
      { flags: '-s, --shell=SHELL', en: 'new login shell for the user account', fa: 'پوستهٔ تازه.' },
      { flags: '-c, --comment=TEXT', en: 'new value of the GECOS field', fa: 'نام کامل یا توضیح.' },
    ],
    root: true,
    category: 'users',
    level: 'advanced',
    module: 'm09',
    dir: '/usr/sbin',
    fa: { title: 'تغییر حساب کاربر', desc: 'مشخصات کاربر را عوض می‌کند. پرکاربردترین حالت، افزودن کاربر به یک گروه با -aG است.' },
    examples: [{ cmd: 'sudo usermod -aG sudo sara', fa: 'sara عضو گروه sudo می‌شود' }],
    mistakes: [{ wrong: 'sudo usermod -G lab sara', fa: 'بدون -a کاربر از همهٔ گروه‌های اضافی دیگرش خارج می‌شود!' }],
    related: ['useradd', 'groups', 'groupadd'],
    run: modifyUser,
  },
  {
    name: 'groupadd',
    summary: 'Create a new group',
    usage: ['groupadd GROUP'],
    root: true,
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/usr/sbin',
    fa: { title: 'ساخت گروه', desc: 'یک گروه تازه می‌سازد و در /etc/group ثبت می‌کند.' },
    examples: [{ cmd: 'sudo groupadd lab', fa: 'ساخت گروه lab' }],
    mistakes: [{ wrong: 'groupadd lab', fa: 'به دسترسی مدیر نیاز دارد: sudo groupadd lab' }],
    related: ['groupdel', 'usermod', 'groups'],
    run: (c) => {
      const name = c.args[0]
      const wrong = operands(c, 1, 1)
      if (wrong !== null) return wrong
      if (c.cred.uid !== 0) return denied(c, '/etc/group')
      if (!VALID_NAME.test(name!)) return c.fail(`'${name}' is not a valid group name`, 'bad-argument', name, 3)
      const groups = readGroups(c.m.fs)
      if (groups.some((g) => g.name === name)) return c.fail(`group '${name}' already exists`, 'exists', name, 9)
      writeGroups(c.m.fs, [...groups, { name: name!, gid: nextId([...groups.map((g) => g.gid), ...readUsers(c.m.fs).map((u) => u.uid)]), members: [] }])
    },
  },
  {
    name: 'groupdel',
    summary: 'Delete a group',
    usage: ['groupdel GROUP'],
    root: true,
    category: 'users',
    level: 'intermediate',
    module: 'm09',
    dir: '/usr/sbin',
    fa: { title: 'حذف گروه', desc: 'یک گروه را حذف می‌کند. گروه اصلی یک کاربر را نمی‌شود حذف کرد.' },
    examples: [{ cmd: 'sudo groupdel lab', fa: 'حذف گروه lab' }],
    mistakes: [{ wrong: 'sudo groupdel student', fa: 'student گروه اصلی یک کاربر است و حذف نمی‌شود.' }],
    related: ['groupadd', 'userdel'],
    run: (c) => {
      const name = c.args[0]
      const wrong = operands(c, 1, 1)
      if (wrong !== null) return wrong
      if (c.cred.uid !== 0) return denied(c, '/etc/group')
      const groups = readGroups(c.m.fs)
      const g = groups.find((x) => x.name === name)
      if (!g) return c.fail(`group '${name}' does not exist`, 'bad-argument', name, 6)
      const owner = readUsers(c.m.fs).find((u) => u.gid === g.gid)
      if (owner) return c.fail(`cannot remove the primary group of user '${owner.name}'`, 'other', name, 8)
      writeGroups(c.m.fs, groups.filter((x) => x !== g))
      c.m.fs.relabel('group', name!, String(g.gid))
    },
  },
]
