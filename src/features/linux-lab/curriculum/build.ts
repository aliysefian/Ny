import { normalizePath } from '../engine/fs'
import { createMachine, HOME, STUDENT_ACCESS } from '../engine/initial'
import type { Machine } from '../engine/machine'
import { groupsOf, readUsers, ROOT_ACCESS } from '../engine/users'
import type { EnvironmentSpec } from './types'

/** Builds the starting computer of a lesson, challenge or exam. Relative paths are inside the student's home. */
export function buildMachine(spec: EnvironmentSpec = {}, now?: () => number): Machine {
  const m = createMachine({
    now,
    setup: (machine) => {
      const { fs } = machine
      const own = (path: string, owner?: string, group?: string, mode?: number) => {
        const node = fs.peek(path)!
        const user = owner ?? (path.startsWith(`${HOME}/`) ? 'student' : 'root')
        const account = readUsers(fs).find((u) => u.name === user)
        node.owner = user
        node.group = group ?? (account ? groupsOf(fs, account)[0]! : user)
        if (mode !== undefined) node.permissions = mode
      }
      const parents = (path: string) => {
        const parts = path.split('/').filter(Boolean)
        for (let i = 1; i <= parts.length; i++) {
          const p = `/${parts.slice(0, i).join('/')}`
          if (!fs.peek(p)) {
            fs.mkdir(p, ROOT_ACCESS)
            own(p)
          }
        }
      }
      spec.setup?.(machine)
      for (const d of spec.dirs ?? []) {
        const e = typeof d === 'string' ? { path: d } : d
        const path = normalizePath(e.path, HOME)
        parents(path)
        own(path, e.owner, e.group, e.mode)
      }
      for (const [name, value] of Object.entries(spec.files ?? {})) {
        const e = typeof value === 'string' ? { text: value } : value
        const path = normalizePath(name, HOME)
        parents(normalizePath(`${path}/..`))
        fs.write(path, e.text, ROOT_ACCESS)
        own(path, e.owner, e.group, e.mode)
      }
    },
  })
  if (spec.cwd) m.session.cwd = normalizePath(spec.cwd, STUDENT_ACCESS.cwd)
  spec.after?.(m)
  return m
}
