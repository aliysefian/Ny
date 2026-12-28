import { commands } from './commands'
import { VirtualFs } from './fs'
import { EXECUTABLE_MARK, Machine } from './machine'
import type { Access } from './types'
import { ROOT_ACCESS, setPassword } from './users'

export const HOME = '/home/student'
/** The fictional password of the student account, shown to students in the interface. */
export const STUDENT_PASSWORD = 'student'
export const STUDENT_ACCESS: Access = { cwd: HOME, cred: { name: 'student', uid: 1000, groups: ['student', 'sudo'] }, umask: 0o022 }

const PASSWD = `root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
syslog:x:104:111::/home/syslog:/usr/sbin/nologin
student:x:1000:1000:Lab Student:/home/student:/bin/bash
`
const GROUP = `root:x:0:
daemon:x:1:
adm:x:4:syslog,student
sudo:x:27:student
www-data:x:33:
shadow:x:42:
users:x:100:
syslog:x:111:
student:x:1000:
`
const BASHRC = `# ~/.bashrc: this file runs every time a terminal opens
alias ll='ls -alF'
alias la='ls -A'
`
const WELCOME = `Welcome to the Linux Learning Lab!

This is a virtual computer. Nothing you do here can harm your real one,
so feel free to experiment.

Try these commands:
  ls         list files and folders
  pwd        show where you are
  cat FILE   show the text inside a file
`
const SYSLOG = `Jan 12 08:00:01 linux-lab systemd[1]: Started Daily apt activities.
Jan 12 08:01:17 linux-lab sshd[702]: Server listening on 0.0.0.0 port 22.
Jan 12 08:05:42 linux-lab kernel: eth0: link is up
Jan 12 08:17:01 linux-lab CRON[1201]: (root) CMD (run-parts /etc/cron.hourly)
Jan 12 08:31:09 linux-lab sshd[1240]: error: Failed password for guest
Jan 12 08:31:15 linux-lab sshd[1240]: error: Failed password for guest
Jan 12 08:44:50 linux-lab kernel: warning: disk usage above 30%
Jan 12 09:02:33 linux-lab systemd[1]: Started Session 4 of user student.
`

/** Builds the default virtual computer: a simplified Ubuntu with the users root and student. */
export function createMachine(options: { now?: () => number; setup?: (m: Machine) => void } = {}): Machine {
  const now = options.now ?? Date.now
  const fs = new VirtualFs(now)
  const root = ROOT_ACCESS
  const dir = (path: string, mode?: number) => fs.mkdir(path, root, mode)
  const file = (path: string, text: string, mode = 0o644) => (fs.write(path, text, root).permissions = mode)
  for (const d of ['bin', 'boot', 'dev', 'etc', 'home', 'opt', 'usr', 'var']) dir(`/${d}`)
  dir('/root', 0o700)
  dir('/tmp', 0o1777)
  for (const d of ['/usr/bin', '/usr/sbin', '/usr/lib', '/usr/local', '/usr/share', '/var/log', '/var/www']) dir(d)
  for (const c of commands) if (!c.builtin) file(`${c.dir ?? '/usr/bin'}/${c.name}`, `${EXECUTABLE_MARK}${c.name}\n`, 0o755)
  file('/dev/null', '', 0o666)
  fs.peek('/dev/null')!.special = 'null'

  file('/etc/hostname', 'linux-lab\n')
  file('/etc/hosts', '127.0.0.1 localhost\n127.0.1.1 linux-lab\n')
  file('/etc/passwd', PASSWD)
  file('/etc/group', GROUP)
  file('/etc/os-release', 'PRETTY_NAME="Ubuntu 24.04 LTS (simulated)"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\n')
  file('/etc/shadow', '', 0o640)
  fs.peek('/etc/shadow')!.group = 'shadow'
  setPassword(fs, 'root', null)
  setPassword(fs, 'student', STUDENT_PASSWORD)
  file('/root/.bashrc', BASHRC)
  file('/var/log/syslog', SYSLOG, 0o640)
  Object.assign(fs.peek('/var/log/syslog')!, { owner: 'syslog', group: 'adm' })

  dir(HOME, 0o755)
  fs.chown(fs.peek(HOME)!, 'student', 'student', root)
  for (const d of ['Desktop', 'Documents', 'Downloads', 'Pictures']) fs.mkdir(d, STUDENT_ACCESS)
  fs.write('.bashrc', BASHRC, STUDENT_ACCESS)
  fs.write('welcome.txt', WELCOME, STUDENT_ACCESS)

  const m = new Machine({ fs, now })
  options.setup?.(m)
  m.openSession('student', 'login', true)
  return m
}
