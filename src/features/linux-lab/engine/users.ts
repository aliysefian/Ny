import { sha256 } from './sha256'
import type { VirtualFs } from './fs'
import type { Access, Cred } from './types'

/** Accounts live in /etc/passwd, /etc/group and /etc/shadow of the virtual filesystem, so `cat /etc/passwd` always tells the truth. */
export interface User {
  name: string
  uid: number
  gid: number
  comment: string
  home: string
  shell: string
}
export interface Group {
  name: string
  gid: number
  members: string[]
}

export const ROOT_ACCESS: Access = { cwd: '/', cred: { name: 'root', uid: 0, groups: ['root'] }, umask: 0o022 }

const lines = (fs: VirtualFs, path: string) => (fs.peek(path)?.content ?? '').split('\n').filter((l) => l && !l.startsWith('#'))

export function readUsers(fs: VirtualFs): User[] {
  return lines(fs, '/etc/passwd').flatMap((l) => {
    const [name, , uid, gid, comment, home, shell] = l.split(':')
    return name && shell !== undefined ? [{ name, uid: Number(uid), gid: Number(gid), comment: comment!, home: home!, shell }] : []
  })
}
export function readGroups(fs: VirtualFs): Group[] {
  return lines(fs, '/etc/group').flatMap((l) => {
    const [name, , gid, members] = l.split(':')
    return name && gid !== undefined ? [{ name, gid: Number(gid), members: (members ?? '').split(',').filter(Boolean) }] : []
  })
}
export const findUser = (fs: VirtualFs, name: string) => readUsers(fs).find((u) => u.name === name)

const save = (fs: VirtualFs, path: string, rows: string[]) => {
  const emit = fs.onEvent
  fs.onEvent = () => {}
  try {
    fs.write(path, rows.map((r) => `${r}\n`).join(''), ROOT_ACCESS)
  } finally {
    fs.onEvent = emit
  }
}
export const writeUsers = (fs: VirtualFs, users: User[]) =>
  save(fs, '/etc/passwd', users.map((u) => [u.name, 'x', u.uid, u.gid, u.comment, u.home, u.shell].join(':')))
export const writeGroups = (fs: VirtualFs, groups: Group[]) => save(fs, '/etc/group', groups.map((g) => [g.name, 'x', g.gid, g.members.join(',')].join(':')))

/** Group names of a user, primary group first. */
export function groupsOf(fs: VirtualFs, user: User): string[] {
  const groups = readGroups(fs)
  const primary = groups.find((g) => g.gid === user.gid)?.name ?? String(user.gid)
  return [primary, ...groups.filter((g) => g.name !== primary && g.members.includes(user.name)).map((g) => g.name)]
}

export function credOf(fs: VirtualFs, name: string): Cred {
  const user = findUser(fs, name)
  // An account may disappear while logged in (or /etc/passwd may be damaged); root always stays root.
  if (!user) return name === 'root' ? { name, uid: 0, groups: ['root'] } : { name, uid: 65534, groups: [] }
  return { name, uid: user.uid, groups: groupsOf(fs, user) }
}

/* ---------------------------------------------------------- fictional passwords */
const digest = (salt: string, password: string) => sha256(`${salt}$${password}`)

const shadowRows = (fs: VirtualFs) => lines(fs, '/etc/shadow').map((l) => l.split(':'))

export function setPassword(fs: VirtualFs, name: string, password: string | null) {
  const salt = Math.random().toString(36).slice(2, 10)
  const value = password === null ? '!' : `$sim$${salt}$${digest(salt, password)}`
  const rows = shadowRows(fs)
  const row = rows.find((r) => r[0] === name)
  if (row) row[1] = value
  else rows.push([name, value, '20450', '0', '99999', '7', '', '', ''])
  save(fs, '/etc/shadow', rows.map((r) => r.join(':')))
}
export function removePassword(fs: VirtualFs, name: string) {
  save(fs, '/etc/shadow', shadowRows(fs).filter((r) => r[0] !== name).map((r) => r.join(':')))
}
export function checkPassword(fs: VirtualFs, name: string, password: string): boolean {
  const [, , salt, hash] = shadowRows(fs).find((r) => r[0] === name)?.[1]?.split('$') ?? []
  return salt !== undefined && hash !== undefined && digest(salt, password) === hash
}
export const hasPassword = (fs: VirtualFs, name: string) => shadowRows(fs).find((r) => r[0] === name)?.[1]?.startsWith('$sim$') ?? false
