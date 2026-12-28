import { LIMITS } from './limits'

/** Simulated processes. Nothing here measures the real computer. */
export interface Process {
  pid: number
  ppid: number
  user: string
  command: string
  cpu: number
  /** Resident memory in KiB. */
  rss: number
  startedAt: number
  /** Finishes by itself at this time (background sleep). */
  endsAt?: number
  /** Needs kill -9: ignores a polite SIGTERM. */
  stubborn?: boolean
  tty: string
  /** Job number of a process started with &. */
  job?: number
}

export const TOTAL_MEMORY = 4 * 1024 * 1024
const BASE_MEMORY = 620 * 1024

export class ProcessTable {
  list: Process[] = []
  next = 2100

  constructor(boot: number) {
    const add = (pid: number, user: string, command: string, rss: number, cpu = 0, ppid = 1, tty = '?') =>
      this.list.push({ pid, ppid, user, command, rss, cpu, startedAt: boot, tty })
    add(1, 'root', '/sbin/init', 11800, 0, 0)
    add(2, 'root', '[kthreadd]', 0, 0, 0)
    add(312, 'root', '/lib/systemd/systemd-journald', 15200)
    add(640, 'syslog', '/usr/sbin/rsyslogd -n', 5900)
    add(655, 'root', '/usr/sbin/cron -f', 3100)
    add(702, 'root', '/usr/sbin/sshd -D', 8700)
    add(1320, 'root', 'login -- student', 4200)
    add(1344, 'student', '-bash', 5200, 0, 1320, 'pts/0')
  }

  /** Drops finished background jobs. */
  sweep(now: number) {
    this.list = this.list.filter((p) => p.endsAt === undefined || p.endsAt > now)
  }
  spawn(p: Partial<Process> & { user: string; command: string }, now: number): Process | null {
    if (this.list.length >= LIMITS.processes) return null
    this.next += 1 + (this.next % 3)
    const proc: Process = { pid: this.next, ppid: 1344, cpu: 0, rss: 1800, startedAt: now, tty: 'pts/0', ...p }
    this.list.push(proc)
    return proc
  }
  remove(pid: number) {
    this.list = this.list.filter((p) => p.pid !== pid)
  }
  get usedMemory() {
    return BASE_MEMORY + this.list.reduce((s, p) => s + p.rss, 0)
  }
  get load() {
    return this.list.reduce((s, p) => s + p.cpu, 0) / 100
  }
}
