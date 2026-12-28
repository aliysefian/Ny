import { stripAnsi } from './ansi'
import { getCommand } from './commands'
import { allowed, FsError, joinPath, normalizePath, VirtualFs, type FsSnapshot } from './fs'
import { escapeGlob, globMatch, hasGlob, unescapeGlob } from './glob'
import { LIMITS } from './limits'
import { defaultNetwork, type NetworkState } from './network'
import { helpText, Options, parseOptions } from './options'
import { expandBraces, IncompleteInput, parse, ShellSyntaxError, type ListItem, type SimpleCommand, type Word } from './parser'
import { ProcessTable, type Process } from './processes'
import { Interrupt, type Access, type CommandDef, type CommandTrace, type Cred, type Ctx, type ExecRecord, type Gen, type Issue, type IssueKind, type Session, type SessionKind } from './types'
import { credOf, findUser, setPassword } from './users'
import { collate, issueKind, own } from './util'

export const EXECUTABLE_MARK = '\u007fELF '
export const SNAPSHOT_VERSION = 1

interface Sink {
  write: (text: string) => void
  tty: boolean
}
interface Io {
  stdin: string | null
  out: Sink
  err: Sink
}
interface RunOptions {
  io: Io
  session: Session
  cred: Cred
  env?: Record<string, string>
  /** Started by another program instead of the shell: builtins are not visible. */
  via?: string
  raw?: string
}

class LimitError extends Error {}
/** `exit` inside a script, substitution or pipeline stage: ends that subshell only. */
export class ExitShell extends Error {
  constructor(public code: number) {
    super('exit')
  }
}

export interface MachineSnapshot {
  version: typeof SNAPSHOT_VERSION
  fs: FsSnapshot
  sessions: Session[]
  processes: { list: Process[]; next: number }
  net: NetworkState
  log: ExecRecord[]
  hostname: string
  bootedAt: number
  closed: boolean
}

export interface MachineOptions {
  fs: VirtualFs
  now?: () => number
  hostname?: string
  bootedAt?: number
}

const DEFAULT_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'

/** One virtual computer: filesystem, users, sessions, processes, network, and the shell that ties them together. */
export class Machine {
  fs: VirtualFs
  sessions: Session[] = []
  procs: ProcessTable
  net: NetworkState = defaultNetwork()
  /** Everything the student ran, oldest first. */
  log: ExecRecord[] = []
  hostname: string
  bootedAt: number
  /** The last session was closed with exit/Ctrl+D. */
  closed = false
  cols = 80
  /** false: behave as if the output were a file (used to compare with a real shell). */
  tty = true
  now: () => number
  /** Receives everything written to the screen. */
  onOutput: (text: string) => void = () => {}
  /** When each user last proved their identity to sudo. Not saved: a reload asks again. */
  sudoStamps: Record<string, number> = {}

  private record: ExecRecord | null = null
  private budget = 0
  private depth = 0

  constructor({ fs, now = Date.now, hostname = 'linux-lab', bootedAt }: MachineOptions) {
    this.fs = fs
    this.now = now
    this.hostname = hostname
    this.bootedAt = bootedAt ?? now() - (2 * 60 + 14) * 60_000
    this.procs = new ProcessTable(this.bootedAt)
    this.watchFs()
  }

  private watchFs() {
    this.fs.onEvent = (e) => {
      if (this.record && this.record.events.length < 500) this.record.events.push(e)
    }
  }

  /* ----------------------------------------------------------- snapshots */
  snapshot(): MachineSnapshot {
    return structuredClone({
      version: SNAPSHOT_VERSION,
      fs: this.fs.snapshot(),
      sessions: this.sessions,
      processes: { list: this.procs.list, next: this.procs.next },
      net: this.net,
      log: this.log,
      hostname: this.hostname,
      bootedAt: this.bootedAt,
      closed: this.closed,
    })
  }
  static restore(data: MachineSnapshot, now: () => number = Date.now): Machine | null {
    const fs = VirtualFs.restore(data.fs, now)
    if (!fs || !data.sessions.length) return null
    const m = new Machine({ fs, now, hostname: data.hostname, bootedAt: data.bootedAt })
    const copy = structuredClone(data)
    m.sessions = copy.sessions
    m.procs.list = copy.processes.list
    m.procs.next = copy.processes.next
    m.net = copy.net
    m.log = copy.log
    m.closed = copy.closed
    return m
  }

  /** Prepares an account for an exercise. */
  setPassword(user: string, password: string) {
    setPassword(this.fs, user, password)
  }

  /* ------------------------------------------------------------ sessions */
  get session(): Session {
    return this.sessions.at(-1)!
  }
  get user() {
    return this.session.user
  }
  /** Path as shown in the prompt: the home directory becomes ~. */
  get promptPath() {
    const home = this.session.env.HOME ?? ''
    const { cwd } = this.session
    return cwd === home ? '~' : home.length > 1 && cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd
  }
  get promptText() {
    return `${this.user}@${this.hostname}:${this.promptPath}${credOf(this.fs, this.user).uid === 0 ? '#' : '$'} `
  }
  access(session = this.session, cred = credOf(this.fs, session.user)): Access {
    return { cwd: session.cwd, cred, umask: session.umask }
  }

  openSession(user: string, kind: SessionKind, login: boolean): Session {
    const account = findUser(this.fs, user)
    const parent = this.sessions.at(-1)
    const home = account?.home ?? '/'
    const shell = account?.shell ?? '/bin/bash'
    const fresh: Record<string, string> = { HOME: home, USER: user, LOGNAME: user, SHELL: shell, PATH: DEFAULT_PATH, LANG: 'en_US.UTF-8', TERM: 'xterm-256color' }
    const inherited = parent && !login ? Object.fromEntries(parent.exported.map((k) => [k, own(parent.env, k) ?? ''])) : null
    // `su user` keeps the caller's directory and variables; only HOME and SHELL follow the new user (USER too, unless it is root).
    const env = inherited ? { ...inherited, HOME: home, SHELL: shell, ...(user === 'root' && kind === 'su' ? {} : { USER: user, LOGNAME: user }) } : fresh
    const homeExists = this.fs.peek(home)?.type === 'directory'
    const session: Session = {
      user,
      kind,
      login,
      cwd: parent && !login ? parent.cwd : homeExists ? this.fs.pathOf(this.fs.peek(home)!) : '/',
      prevCwd: null,
      env,
      exported: Object.keys(env),
      aliases: {},
      umask: 0o022,
      history: [],
      lastExit: 0,
    }
    this.sessions.push(session)
    this.closed = false
    this.runRc(session)
    return session
  }

  /** Runs ~/.bashrc silently as far as the log is concerned; it cannot ask questions. */
  private runRc(session: Session) {
    const text = this.fs.peek(joinPath(session.env.HOME ?? '/', '.bashrc'))?.content
    if (!text) return
    const { record, budget } = this
    this.record = null
    this.budget = LIMITS.commandsPerLine
    try {
      const run = this.runText(text, session, credOf(this.fs, session.user), this.screen())
      for (let step = run.next(); !step.done; ) step = run.next(null)
    } catch (e) {
      if (!(e instanceof ExitShell || e instanceof LimitError || e instanceof FsError)) throw e
    } finally {
      this.record = record
      this.budget = budget
    }
  }

  /** Ends the current shell. The first shell cannot be popped: the terminal shows it as closed until restarted. */
  closeSession() {
    this.onOutput(this.session.login ? 'logout\n' : 'exit\n')
    if (this.sessions.length > 1) this.sessions.pop()
    else this.closed = true
  }
  reopen() {
    const user = this.sessions[0]!.user
    this.sessions = []
    this.openSession(findUser(this.fs, user) ? user : 'root', 'login', true)
  }

  /* ----------------------------------------------------------- execution */
  private screen(): Io {
    const sink: Sink = { write: (t) => this.onOutput(t), tty: this.tty }
    return { stdin: null, out: sink, err: sink }
  }

  /** Runs one typed line. The caller drives the generator and answers its requests. */
  *execute(input: string): Gen<ExecRecord | null> {
    if (this.closed) return null
    let line = input.replace(/\s+$/, '')
    if (!line.trim()) return null
    const { session } = this
    const record: ExecRecord = {
      seq: (this.log.at(-1)?.seq ?? 0) + 1,
      line,
      at: this.now(),
      exit: 0,
      commands: [],
      pipelines: [],
      events: [],
      issues: [],
      before: { user: session.user, cwd: session.cwd, depth: this.sessions.length },
      after: { user: session.user, cwd: session.cwd, depth: this.sessions.length },
      redirects: [],
    }
    this.record = record
    this.budget = LIMITS.commandsPerLine
    this.depth = 0
    this.procs.sweep(this.now())
    const io = this.screen()
    const complain = (message: string, kind: IssueKind, code: number) => {
      io.err.write(`bash: ${message}\n`)
      record.issues.push({ kind, command: 'bash', detail: message })
      session.lastExit = code
    }
    try {
      if (line.length > LIMITS.lineLength) {
        line = line.slice(0, 80)
        throw new LimitError('command line too long')
      }
      const bang = /^!(!|\d+|[A-Za-z]\w*)$/.exec(line.trim())
      if (bang) {
        const h = session.history
        const found = bang[1] === '!' ? h.at(-1) : /^\d/.test(bang[1]!) ? h[Number(bang[1]) - 1] : h.findLast((x) => x.startsWith(bang[1]!))
        if (!found) {
          complain(`${line.trim()}: event not found`, 'other', 1)
          return record
        }
        line = found
        io.out.write(`${line}\n`)
      }
      let items: ListItem[]
      for (;;) {
        try {
          items = parse(line, session.aliases)
          break
        } catch (e) {
          if (!(e instanceof IncompleteInput)) {
            this.remember(session, line)
            throw e
          }
          const more = yield { type: 'input', prompt: '> ', secret: false }
          if (more === null) {
            this.remember(session, line)
            throw new ShellSyntaxError('syntax error: unexpected end of file')
          }
          line += (e.message === '\\' ? '' : '\n') + more
          if (e.message === '\\') line = line.replace(/\\(?=[^\\]*$)/, '')
        }
      }
      record.line = line
      this.remember(session, line)
      session.lastExit = yield* this.runList(items, { io, session, cred: credOf(this.fs, session.user) })
    } catch (e) {
      if (e instanceof Interrupt) session.lastExit = 130
      else if (e instanceof ShellSyntaxError) complain(e.message, 'syntax', 2)
      else if (e instanceof LimitError) complain(`[simulator] ${e.message}`, 'limit', 1)
      else if (e instanceof FsError) complain(e.message, issueKind(e.code), 1)
      else throw e
    } finally {
      const now = this.session
      record.exit = session.lastExit
      record.after = { user: now.user, cwd: now.cwd, depth: this.closed ? 0 : this.sessions.length }
      for (const c of record.commands) {
        c.stdout = stripAnsi(c.stdout)
        c.stderr = stripAnsi(c.stderr)
      }
      this.log.push(record)
      if (this.log.length > LIMITS.log) this.log.shift()
      this.record = null
    }
    return record
  }

  private remember(session: Session, line: string) {
    // Ubuntu's HISTCONTROL=ignoreboth: no repeated lines, nothing that starts with a space.
    if (line.startsWith(' ') || session.history.at(-1) === line) return
    session.history.push(line)
    if (session.history.length > LIMITS.history) session.history.shift()
  }

  /** Runs shell source (a script, a substitution, .bashrc) in the given session. */
  *runText(text: string, session: Session, cred: Cred, io: Io): Gen<number> {
    if (++this.depth > LIMITS.scriptDepth) throw new LimitError('scripts are nested too deeply')
    try {
      return yield* this.runList(parse(text, session.aliases), { io, session, cred })
    } catch (e) {
      if (!(e instanceof ShellSyntaxError || e instanceof IncompleteInput)) throw e
      io.err.write(`bash: ${e instanceof IncompleteInput ? 'syntax error: unexpected end of file' : e.message}\n`)
      this.record?.issues.push({ kind: 'syntax', command: 'bash', detail: e.message })
      return 2
    } finally {
      this.depth--
    }
  }

  private *runList(items: ListItem[], ctx: RunOptions): Gen<number> {
    let last = 0
    const interactive = this.sessions.includes(ctx.session)
    for (const item of items) {
      if (item.op === '&&' && last !== 0) continue
      if (item.op === '||' && last === 0) continue
      last = item.background ? yield* this.runBackground(item, ctx) : yield* this.runPipeline(item.commands, ctx)
      ctx.session.lastExit = last
      // `su`, `bash` and `exit` change the current shell; the rest of the line belongs to the old one.
      if (this.closed || (interactive && !this.sessions.includes(ctx.session))) break
    }
    return last
  }

  private *runBackground(item: ListItem, ctx: RunOptions): Gen<number> {
    const raw = item.commands.map((c) => c.raw).join(' | ')
    const words = item.commands[0]!.words
    const job = 1 + Math.max(0, ...this.procs.list.map((p) => p.job ?? 0))
    const seconds = item.commands.length === 1 && words[0]?.raw === 'sleep' ? Number(words[1]?.raw) : NaN
    const proc = this.procs.spawn({ user: ctx.cred.name, command: raw, job, rss: 1900, ...(seconds > 0 ? { endsAt: this.now() + seconds * 1000 } : {}) }, this.now())
    if (!proc) throw new LimitError('too many processes')
    ctx.io.err.write(`[${job}] ${proc.pid}\n`)
    if (seconds > 0) {
      this.trace(ctx, words.map((w) => w.raw), raw).exit = 0
      return 0
    }
    // Everything else finishes immediately, so it simply runs now.
    try {
      const code = yield* this.runPipeline(item.commands, { ...ctx, session: this.subshell(ctx.session), io: { ...ctx.io, stdin: '' } })
      ctx.io.err.write(`[${job}]+  ${code ? `Exit ${code}` : 'Done'}                    ${raw}\n`)
    } finally {
      this.procs.remove(proc.pid)
    }
    return 0
  }

  subshell(s: Session): Session {
    return structuredClone(s)
  }

  private *runPipeline(commands: SimpleCommand[], ctx: RunOptions): Gen<number> {
    if (commands.length === 1) return yield* this.runSimple(commands[0]!, ctx)
    let stdin = ctx.io.stdin
    let code = 0
    const stages: number[] = []
    for (const [i, cmd] of commands.entries()) {
      const last = i === commands.length - 1
      let buffer = ''
      const out: Sink = last ? ctx.io.out : { tty: false, write: (t) => void (buffer += t) }
      if (this.record) stages.push(this.record.commands.length)
      try {
        code = yield* this.runSimple(cmd, { ...ctx, session: this.subshell(ctx.session), io: { stdin, out, err: ctx.io.err } })
      } catch (e) {
        if (!(e instanceof ExitShell)) throw e
        code = e.code
      }
      stdin = buffer
    }
    this.record?.pipelines.push(stages)
    return code
  }

  private *runSimple(cmd: SimpleCommand, ctx: RunOptions): Gen<number> {
    const { session } = ctx
    const a = this.access(session, ctx.cred)
    const argv: string[] = []
    for (const w of cmd.words) for (const b of expandBraces(w)) argv.push(...(yield* this.expandWord(b, ctx, true)))
    if (argv.length > LIMITS.wordsPerCommand) throw new LimitError('argument list too long')
    const assigned: Record<string, string> = {}
    for (const { name, value } of cmd.assigns) assigned[name] = (yield* this.expandWord(value, ctx, false)).join(' ')

    let { stdin } = ctx.io
    const sinks: Record<1 | 2, Sink> = { 1: ctx.io.out, 2: ctx.io.err }
    const files: { path: string; text: string }[] = []
    for (const r of cmd.redirects) {
      if (r.op === 'dup') {
        sinks[r.fd] = sinks[r.to]
        continue
      }
      const names = yield* this.expandWord(r.target, ctx, true)
      const path = names[0]
      try {
        if (names.length !== 1 || path === undefined) {
          ctx.io.err.write(`bash: ${r.target.raw}: ambiguous redirect\n`)
          return 1
        }
        if (r.fd === 0) stdin = this.fs.read(path, a)
        else {
          const append = r.op === '>>'
          this.fs.write(path, '', a, append)
          const file = { path, text: '' }
          files.push(file)
          this.record?.redirects.push({ path: normalizePath(path, session.cwd), append })
          const sink: Sink = { tty: false, write: (t) => void (file.text += t) }
          if (r.fd === 'both') sinks[1] = sinks[2] = sink
          else sinks[r.fd] = sink
        }
      } catch (e) {
        if (!(e instanceof FsError)) throw e
        // The shell opens the file before the command starts, so sudo does not help here.
        ctx.io.err.write(`bash: ${path}: ${e.message}\n`)
        this.report(null, { kind: issueKind(e.code), command: 'redirect', detail: path })
        return 1
      }
    }

    if (!argv.length) {
      for (const [k, v] of Object.entries(assigned)) session.env[k] = v
      return 0
    }
    try {
      return yield* this.runArgv(argv, { ...ctx, io: { stdin, out: sinks[1], err: sinks[2] }, env: { ...this.exportedEnv(session), ...assigned }, raw: cmd.raw })
    } finally {
      this.flushRedirects(files, a, ctx.io.err)
    }
  }

  private flushRedirects(files: { path: string; text: string }[], a: Access, err: Sink) {
    for (const f of files) {
      if (!f.text) continue
      try {
        this.fs.write(f.path, stripAnsi(f.text), a, true)
      } catch (e) {
        if (!(e instanceof FsError)) throw e
        err.write(`bash: write error: ${e.message}\n`)
        this.report(null, { kind: issueKind(e.code), command: 'redirect', detail: f.path })
      }
    }
  }

  exportedEnv(session: Session): Record<string, string> {
    return { ...Object.fromEntries(session.exported.flatMap((k) => (Object.hasOwn(session.env, k) ? [[k, session.env[k]!]] : []))), PWD: session.cwd }
  }

  private trace(ctx: RunOptions, argv: string[], raw: string): CommandTrace {
    const t: CommandTrace = { name: argv[0]!, argv, raw, exit: 0, user: ctx.cred.name, cwd: ctx.session.cwd, sudo: ctx.via === 'sudo', stdout: '', stderr: '', issues: [] }
    if (this.record && this.record.commands.length < LIMITS.commandsPerLine) this.record.commands.push(t)
    return t
  }
  private report(trace: CommandTrace | null, issue: Issue) {
    trace?.issues.push(issue)
    if (this.record && this.record.issues.length < 50) this.record.issues.push(issue)
  }

  /** Where a command name leads: a builtin, a program file, a script, or nothing. */
  resolveCommand(name: string, session: Session, cred: Cred, builtins = true): { def?: CommandDef; script?: string; path?: string; problem?: 'missing' | 'denied' | 'directory' | 'not-found-path' } {
    const builtin = getCommand(name)
    if (builtins && builtin?.builtin) return { def: builtin }
    const a = this.access(session, cred)
    const paths = name.includes('/') ? [name] : (session.env.PATH ?? '').split(':').map((d) => joinPath(d, name))
    for (const path of paths) {
      let node
      try {
        node = this.fs.find(path, a)
      } catch (e) {
        if (!(e instanceof FsError)) throw e
        if (name.includes('/')) return { problem: 'denied' }
        continue
      }
      if (!node) continue
      if (node.type === 'directory') {
        if (name.includes('/')) return { problem: 'directory' }
        continue
      }
      if (!allowed(node, cred, 1)) {
        if (name.includes('/')) return { problem: 'denied' }
        continue
      }
      const content = node.content ?? ''
      const def = content.startsWith(EXECUTABLE_MARK) ? getCommand(content.slice(EXECUTABLE_MARK.length).trim()) : undefined
      return def ? { def, path } : { script: content, path }
    }
    return { problem: name.includes('/') ? 'not-found-path' : 'missing' }
  }

  /** Runs an already expanded command. Also the entry point for commands that start others (sudo, find -exec). */
  *runArgv(argv: string[], ctx: RunOptions): Gen<number> {
    if (--this.budget < 0) throw new LimitError('too many commands in one line')
    const { session, cred, io } = ctx
    const name = argv[0]!
    const trace = this.trace(ctx, argv, ctx.raw ?? argv.join(' '))
    let written = 0
    const guard = (sink: Sink, key: 'stdout' | 'stderr') => (text: string) => {
      const room = LIMITS.outputChars - written
      written += text.length
      if (trace[key].length < LIMITS.loggedOutput) trace[key] += text.slice(0, LIMITS.loggedOutput - trace[key].length)
      sink.write(text.length > room ? text.slice(0, Math.max(0, room)) : text)
      if (written > LIMITS.outputChars) throw new LimitError('output is too long and was cut off')
    }
    const out = guard(io.out, 'stdout')
    const err = guard(io.err, 'stderr')
    const found = this.resolveCommand(name, session, cred, !ctx.via)
    if (found.problem) {
      const prefix = ctx.via ?? 'bash'
      const [message, kind, code] = {
        missing: ['command not found', 'unknown-command', 127] as const,
        'not-found-path': ['No such file or directory', 'not-found', 127] as const,
        denied: ['Permission denied', 'permission', 126] as const,
        directory: ['Is a directory', 'is-directory', 126] as const,
      }[found.problem]
      err(`${prefix}: ${name}: ${message}\n`)
      this.report(trace, { kind, command: ctx.via === 'sudo' && getCommand(name)?.builtin ? 'sudo' : name, detail: name })
      return (trace.exit = code)
    }
    if (found.script !== undefined) {
      const sub = this.subshell(session)
      Object.assign(sub.env, ctx.env, Object.fromEntries(argv.map((v, i) => [String(i), v])), { '#': String(argv.length - 1) })
      sub.aliases = {}
      return (trace.exit = yield* this.guardExit(this.runText(found.script, sub, cred, { stdin: io.stdin, out: { tty: io.out.tty, write: out }, err: { tty: io.err.tty, write: err } })))
    }

    const def = found.def!
    const issue = (kind: IssueKind, detail?: string) => this.report(trace, { kind, command: def.name, detail })
    const c: Ctx = {
      m: this,
      def,
      session,
      cred,
      env: ctx.env ?? this.exportedEnv(session),
      a: this.access(session, cred),
      argv,
      args: argv.slice(1),
      o: new Options(),
      stdin: io.stdin,
      tty: io.out.tty,
      sudo: ctx.via === 'sudo',
      out,
      err,
      issue,
      fail: (message, kind = 'other', detail, code = 1) => {
        err(`${def.builtin ? 'bash: ' : ''}${def.name}: ${message}\n`)
        issue(kind, detail)
        return code
      },
    }
    if (!def.raw) {
      const parsed = parseOptions(def, c.args)
      if ('kind' in parsed) {
        const usage = def.builtin ? `\n${def.name}: usage: ${def.usage[0]}` : `\nTry '${def.name} --help' for more information.`
        const text = def.builtin && parsed.kind === 'bad-option' ? `${parsed.option}: invalid option` : parsed.message
        return (trace.exit = c.fail(text + usage, parsed.kind === 'missing-argument' ? 'missing-operand' : parsed.kind, parsed.option, def.usageExit ?? (def.builtin ? 2 : 1)))
      }
      c.o = parsed.o
      c.args = parsed.rest
    }
    if (def.raw ? argv[1] === '--help' && argv.length === 2 && def.name !== 'echo' : c.o.has('help')) {
      out(helpText(def))
      return 0
    }
    try {
      const result = def.run(c)
      trace.exit = (typeof result === 'object' ? yield* result : result) ?? 0
    } catch (e) {
      trace.exit = e instanceof Interrupt ? 130 : e instanceof ExitShell ? e.code : 1
      if (!(e instanceof FsError)) throw e
      c.fail(e.message, issueKind(e.code))
    }
    return trace.exit
  }

  private *guardExit(run: Gen<number>): Gen<number> {
    try {
      return yield* run
    } catch (e) {
      if (e instanceof ExitShell) return e.code
      throw e
    }
  }

  /* ----------------------------------------------------------- expansion */
  private variable(name: string, s: Session): string {
    if (name === '?') return String(s.lastExit)
    if (name === '$') return '1344'
    if (name === 'PWD') return s.cwd
    return own(s.env, name) ?? (name === '0' ? 'bash' : name === '#' ? '0' : '')
  }

  /** Tilde, variables, $(command), word splitting and wildcards, in the order the shell applies them. */
  private *expandWord(word: Word, ctx: RunOptions, split: boolean): Gen<string[]> {
    const { session } = ctx
    const fields: { text: string; pattern: string }[] = []
    let cur: { text: string; pattern: string } | null = null
    const add = (v: string, quoted: boolean) => {
      cur ??= { text: '', pattern: '' }
      cur.text += v
      cur.pattern += quoted ? escapeGlob(v) : v.replace(/\\/g, '\\\\')
    }
    const flush = () => {
      if (cur) fields.push(cur)
      cur = null
    }
    for (const [i, part] of word.parts.entries()) {
      if (part.t === 'lit') {
        let { v } = part
        const tilde = i === 0 && !part.q ? /^~([\w-]*)(?=\/|$)/.exec(v) : null
        if (tilde && (tilde[0].length < v.length || word.parts.length === 1)) {
          const home = tilde[1] ? findUser(this.fs, tilde[1])?.home : session.env.HOME
          if (home !== undefined) {
            add(home, true)
            v = v.slice(tilde[0].length)
          }
        }
        add(v, part.q)
        continue
      }
      let value: string
      if (part.t === 'var') value = this.variable(part.name, session)
      else {
        let text = ''
        const sink: Sink = { tty: false, write: (t) => void (text += t) }
        session.lastExit = yield* this.guardExit(this.runText(part.src, this.subshell(session), ctx.cred, { stdin: ctx.io.stdin, out: sink, err: ctx.io.err }))
        value = stripAnsi(text).replace(/\n+$/, '')
      }
      if (part.q || !split) add(value, part.q)
      else {
        const pieces = value.split(/[ \t\n]+/)
        for (const [k, piece] of pieces.entries()) {
          if (k > 0) flush()
          if (piece) add(piece, false)
        }
      }
    }
    flush()
    if (!split) return fields.map((f) => f.text)
    return fields.flatMap((f) => {
      const matches = hasGlob(f.pattern) ? this.glob(f.pattern, this.access(session, ctx.cred)) : []
      return matches.length ? matches : [f.text]
    })
  }

  /** Paths matching a wildcard pattern, sorted; hidden files only when the pattern itself starts with a dot. */
  glob(pattern: string, a: Access): string[] {
    let found = [pattern.startsWith('/') ? '/' : '']
    const parts = pattern.split('/').filter(Boolean)
    for (const [i, part] of parts.entries()) {
      const last = i === parts.length - 1
      const next: string[] = []
      for (const base of found) {
        const join = (name: string) => (base === '' ? name : joinPath(base, name))
        try {
          if (!hasGlob(part)) {
            const path = join(unescapeGlob(part))
            if (this.fs.find(path, a, false)) next.push(path)
            continue
          }
          const dir = this.fs.stat(base || '.', a)
          if (dir.type !== 'directory') continue
          for (const n of this.fs.list(dir, a)) {
            if (n.name.startsWith('.') && !part.startsWith('.')) continue
            if (globMatch(part, n.name) && (last || n.type !== 'file')) next.push(join(n.name))
          }
        } catch (e) {
          if (!(e instanceof FsError)) throw e
        }
      }
      found = next
    }
    const tail = pattern.endsWith('/') ? '/' : ''
    return found.sort(collate).map((p) => p + tail)
  }
}
