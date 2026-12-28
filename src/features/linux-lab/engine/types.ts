import type { Machine } from './machine'
import type { Options } from './options'

/* ------------------------------------------------------------- filesystem */
export type NodeType = 'file' | 'directory' | 'symlink'

export interface VNode {
  id: string
  name: string
  type: NodeType
  owner: string
  group: string
  /** Permission bits, e.g. 0o755 (may include sticky 0o1000). */
  permissions: number
  content?: string
  target?: string
  createdAt: number
  modifiedAt: number
  children?: string[]
  parent: string | null
  /** /dev/null: writes are discarded, reads are empty. */
  special?: 'null'
}

export interface Cred {
  name: string
  uid: number
  groups: string[]
}

/** Everything a filesystem call needs to know about its caller. */
export interface Access {
  cwd: string
  cred: Cred
  umask: number
}

export type FsEventType = 'create' | 'modify' | 'delete' | 'chmod' | 'chown' | 'move' | 'copy'
export interface FsEvent {
  type: FsEventType
  path: string
  /** Source path of a copy or move. */
  from?: string
  nodeType: NodeType
  /** Permission bits before/after a chmod. */
  before?: number
  after?: number
}

/* --------------------------------------------------------------- sessions */
export type SessionKind = 'login' | 'su' | 'sudo' | 'bash'
export interface Session {
  user: string
  kind: SessionKind
  /** Login shells (su -, sudo -i, the first shell) start in the user's home with a fresh environment. */
  login: boolean
  cwd: string
  prevCwd: string | null
  env: Record<string, string>
  exported: string[]
  aliases: Record<string, string>
  umask: number
  history: string[]
  lastExit: number
}

/* ------------------------------------------------- interaction with a host */
export type SaveResult = { ok: true; lines: number } | { ok: false; error: string }

/** A command that needs the student (or time) yields one of these; the terminal answers with a Reply. */
export type HostRequest =
  | { type: 'input'; prompt: string; secret: boolean }
  | { type: 'editor'; path: string; content: string; isNew: boolean; writable: boolean; save: (path: string, text: string) => SaveResult }
  | { type: 'pager'; text: string; title: string }
  | { type: 'live'; render: () => string; interval: number }
  | { type: 'sleep'; ms: number }

/** Text typed by the student, or null for end-of-input (Ctrl+D) and "done". */
export type Reply = string | null
export type Gen<T> = Generator<HostRequest, T, Reply>

/** Thrown into a running command when the student presses Ctrl+C. */
export class Interrupt extends Error {}

/* ---------------------------------------------------------------- tracing */
export type IssueKind =
  | 'unknown-command'
  | 'missing-operand'
  | 'extra-operand'
  | 'bad-option'
  | 'unsupported-option'
  | 'bad-argument'
  | 'syntax'
  | 'auth'
  | 'not-sudoer'
  | 'not-found'
  | 'permission'
  | 'not-directory'
  | 'is-directory'
  | 'exists'
  | 'not-empty'
  | 'limit'
  | 'network'
  | 'other'

/** Machine-readable reason of an error message; the Persian explanations are built from it. */
export interface Issue {
  kind: IssueKind
  command: string
  detail?: string
}

export interface CommandTrace {
  name: string
  argv: string[]
  /** The command as typed (one pipeline stage). */
  raw: string
  exit: number
  user: string
  cwd: string
  sudo: boolean
  stdout: string
  stderr: string
  issues: Issue[]
}

/** What one entered line did. Validators, visual explanations and hints only ever look at this and the machine state. */
export interface ExecRecord {
  /** Increases with every line of this machine. */
  seq: number
  line: string
  at: number
  exit: number
  commands: CommandTrace[]
  /** Pipelines with two or more stages, as indexes into `commands`. */
  pipelines: number[][]
  events: FsEvent[]
  issues: Issue[]
  before: { user: string; cwd: string; depth: number }
  after: { user: string; cwd: string; depth: number }
  /** Files written through > or >> */
  redirects: { path: string; append: boolean }[]
}

/* --------------------------------------------------------------- commands */
export type CommandCategory = 'session' | 'navigation' | 'files' | 'text' | 'users' | 'system' | 'shell' | 'network'
export type CommandLevel = 'beginner' | 'intermediate' | 'advanced'

export interface OptionSpec {
  /** As shown in --help: "-a, --all", "-n, --lines=N", "-name PATTERN". */
  flags: string
  en: string
  fa: string
}

export interface CommandDef {
  name: string
  /** One-line English summary (man/--help). */
  summary: string
  usage: string[]
  description?: string
  options?: OptionSpec[]
  category: CommandCategory
  level: CommandLevel
  /** Curriculum module id that introduces the command. */
  module: string
  /** Part of the textbook (core curriculum) commands. */
  textbook?: boolean
  /** Built into the shell: no file in /bin, not visible to sudo. */
  builtin?: boolean
  /** Directory of the executable, default /usr/bin. */
  dir?: '/bin' | '/usr/bin' | '/usr/sbin'
  /** Needs root for its main job. */
  root?: boolean
  /** Handles its own arguments (no option parsing). */
  raw?: boolean
  /** Accept -5 as a value for this option key (head -5). */
  numeric?: string
  /** Words starting with "-" that are operands, not options (chmod -x file). */
  operand?: RegExp
  /** Real option letters this simulator deliberately does not implement. */
  unsupported?: string
  /** Exit status for usage errors (ls and grep use 2). */
  usageExit?: number
  exitStatus?: string
  fa: { title: string; desc: string }
  examples: { cmd: string; fa: string }[]
  mistakes: { wrong: string; fa: string }[]
  related: string[]
  run: (ctx: Ctx) => number | void | Gen<number | void>
}

export interface Ctx {
  m: Machine
  def: CommandDef
  session: Session
  /** Effective identity: the session's user, or root under sudo. */
  cred: Cred
  env: Record<string, string>
  a: Access
  argv: string[]
  /** Operands, after option parsing (or all arguments for raw commands). */
  args: string[]
  o: Options
  /** Piped or redirected input; null when input would come from the keyboard. */
  stdin: string | null
  /** Output goes to the screen (so colours and columns make sense). */
  tty: boolean
  sudo: boolean
  out: (text: string) => void
  err: (text: string) => void
  issue: (kind: IssueKind, detail?: string) => void
  /** Prints "<name>: <message>" to stderr, records the issue, returns the exit code. */
  fail: (message: string, kind?: IssueKind, detail?: string, code?: number) => number
}
