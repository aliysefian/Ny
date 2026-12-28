import { getCommand } from '../engine/commands'
import { parseOptions } from '../engine/options'
import { HOME } from '../engine/initial'
import type { Machine } from '../engine/machine'
import type { CommandTrace, ExecRecord } from '../engine/types'
import { credOf, findUser, hasPassword } from '../engine/users'
import type { Objective, ObjectiveType } from './types'

/** Objectives proven by something that happened. Once met they stay met; all others follow the current state. */
const EVIDENCE = new Set<ObjectiveType>(['command_executed', 'output_matches', 'session_exited'])
export const isEvidence = (o: Objective) => EVIDENCE.has(o.type)

function commandMatches(o: Extract<Objective, { type: 'command_executed' }>, t: CommandTrace, record: ExecRecord): boolean {
  const names = typeof o.command === 'string' ? [o.command] : o.command
  if (!names.includes(t.name.split('/').at(-1)!)) return false
  if (t.exit !== 0 && !o.anyExit) return false
  if (o.user && t.user !== o.user) return false
  if (o.cwd && t.cwd !== o.cwd) return false
  if (o.options?.length) {
    const def = getCommand(t.name.split('/').at(-1)!)
    const parsed = def && !def.raw ? parseOptions(def, t.argv.slice(1)) : null
    const has = (k: string) => (parsed && 'o' in parsed ? parsed.o.has(k) : t.argv.includes(`-${k}`))
    if (!o.options.every(has)) return false
  }
  return o.args === undefined || new RegExp(o.args).test(t.argv.slice(1).join(' ')) || new RegExp(o.args).test(record.line)
}

export function isMet(o: Objective, m: Machine, records: ExecRecord[]): boolean {
  const { fs } = m
  switch (o.type) {
    case 'file_exists':
      return fs.peek(o.path)?.type === 'file'
    case 'directory_exists':
      return fs.peek(o.path)?.type === 'directory'
    case 'file_not_exists':
      return fs.peek(o.path, false) === null
    case 'file_content_matches': {
      const node = fs.peek(o.path)
      if (node?.type !== 'file') return false
      const text = (node.content ?? '').replace(/\r/g, '')
      // A missing final newline or trailing spaces are not what these exercises are about.
      const tidy = (s: string) => s.split('\n').map((l) => l.trimEnd()).join('\n').trimEnd()
      const hit = o.equals !== undefined ? tidy(text) === tidy(o.equals) : new RegExp(o.pattern ?? '', 'm').test(text)
      return hit !== (o.not ?? false)
    }
    case 'files_equal': {
      const [a, b] = [fs.peek(o.path), fs.peek(o.other)]
      return a?.type === 'file' && b?.type === 'file' && a.id !== b.id && a.content === b.content
    }
    case 'permissions_match':
      return (fs.peek(o.path)?.permissions ?? -1) === o.mode
    case 'owner_matches': {
      const node = fs.peek(o.path)
      return !!node && (o.owner === undefined || node.owner === o.owner) && (o.group === undefined || node.group === o.group)
    }
    case 'current_user_matches':
      return !m.closed && m.user === o.user
    case 'working_directory_matches':
      return !m.closed && m.session.cwd === o.path
    case 'command_executed':
      return records.some((r) => r.commands.some((t) => commandMatches(o, t, r)))
    case 'output_matches':
      return records.some((r) => r.commands.some((t) => (!o.command || t.name === o.command) && t.exit === 0 && new RegExp(o.pattern, o.whole ? '' : 'm').test(t.stdout)))
    case 'session_exited':
      return records.filter((r) => r.after.depth < r.before.depth).length >= (o.times ?? 1)
    case 'user_exists': {
      const u = findUser(fs, o.user)
      return !!u && (!o.home || fs.peek(u.home)?.type === 'directory') && (!o.password || hasPassword(fs, o.user))
    }
    case 'group_member':
      return !!findUser(fs, o.user) && credOf(fs, o.user).groups.includes(o.group)
    case 'process_absent':
      return !m.procs.list.some((p) => p.command.includes(o.name))
    case 'interface_up':
      return m.net.interfaces[o.name]?.up === true
    case 'variable_set':
      return m.session.env[o.name] === o.value && m.session.exported.includes(o.name)
    case 'alias_defined':
      return new RegExp(o.pattern).test(m.session.aliases[o.name] ?? '')
    case 'home_smaller_than': {
      const home = fs.peek(HOME)
      return !!home && fs.treeSize(home) < o.bytes
    }
  }
}

export interface Evaluation {
  /** Same order as the objectives. */
  met: boolean[]
  /** Indexes of evidence objectives met so far; pass back in on the next call. */
  proven: number[]
  complete: boolean
}

/**
 * Evaluates all objectives. `since` limits evidence to lines after that sequence number, so commands from
 * an earlier task never count. Nothing is complete before the student has run at least one command.
 */
export function evaluate(objectives: Objective[], m: Machine, since = 0, proven: number[] = []): Evaluation {
  const records = m.log.filter((r) => r.seq > since)
  const met = objectives.map((o, i) => (isEvidence(o) && proven.includes(i)) || isMet(o, m, records))
  return {
    met,
    proven: objectives.flatMap((o, i) => (isEvidence(o) && met[i] ? [i] : [])),
    complete: (records.length > 0 || proven.length > 0) && met.every(Boolean),
  }
}

/** Authoring check: before the student starts, `keep` objectives must hold and every other one must be open. */
export function verifyStart(objectives: Objective[], m: Machine): string[] {
  const problems = objectives.flatMap((o) => (isMet(o, m, []) === (o.keep ?? false) ? [] : [`${o.type}: ${o.textFa}`]))
  if (objectives.every((o) => o.keep)) problems.push('no open objective')
  return problems
}
