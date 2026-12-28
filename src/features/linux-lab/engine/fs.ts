import { LIMITS } from './limits'
import type { Access, Cred, FsEvent, NodeType, VNode } from './types'

const MESSAGES = {
  ENOENT: 'No such file or directory',
  EACCES: 'Permission denied',
  EPERM: 'Operation not permitted',
  ENOTDIR: 'Not a directory',
  EISDIR: 'Is a directory',
  EEXIST: 'File exists',
  ENOTEMPTY: 'Directory not empty',
  ELOOP: 'Too many levels of symbolic links',
  ENOSPC: 'No space left on device',
  EFBIG: 'File too large',
  EINVAL: 'Invalid argument',
  ENAMETOOLONG: 'File name too long',
} as const
export type FsCode = keyof typeof MESSAGES

export class FsError extends Error {
  constructor(public code: FsCode, public path = '') {
    super(MESSAGES[code])
  }
}

const encoder = new TextEncoder()
export const byteLength = (s: string) => encoder.encode(s).length

/** Lexical clean-up: joins with cwd and resolves "." and "..". Always returns an absolute path. */
export function normalizePath(path: string, cwd = '/'): string {
  const out: string[] = []
  for (const part of (path.startsWith('/') ? path : `${cwd}/${path}`).split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return `/${out.join('/')}`
}

export const baseName = (path: string) => path.replace(/\/+$/, '').split('/').pop() || '/'
export const joinPath = (dir: string, name: string) => (dir.endsWith('/') ? `${dir}${name}` : `${dir}/${name}`)

/** Does `cred` hold permission `bit` (4 read, 2 write, 1 execute/enter) on the node? */
export function allowed(node: VNode, cred: Cred, bit: 1 | 2 | 4): boolean {
  if (cred.uid === 0) return bit !== 1 || node.type === 'directory' || (node.permissions & 0o111) !== 0
  const shift = node.owner === cred.name ? 6 : cred.groups.includes(node.group) ? 3 : 0
  return ((node.permissions >> shift) & bit) !== 0
}

interface Located {
  dir: VNode
  name: string
  node: VNode | null
}

export interface FsSnapshot {
  seq: number
  nodes: VNode[]
}

/** In-memory inode table. Knows nothing about the shell; every call receives the caller's identity. */
export class VirtualFs {
  private nodes = new Map<string, VNode>()
  private seq = 0
  private used = 0
  readonly rootId = 'n0'
  onEvent: (event: FsEvent) => void = () => {}
  /** Increases with every change, so views can memoise on it. */
  revision = 0

  constructor(private now: () => number = Date.now) {
    const t = now()
    this.nodes.set(this.rootId, { id: this.rootId, name: '', type: 'directory', owner: 'root', group: 'root', permissions: 0o755, createdAt: t, modifiedAt: t, children: [], parent: null })
  }

  /* ----------------------------------------------------------- snapshots */
  snapshot(): FsSnapshot {
    return { seq: this.seq, nodes: [...this.nodes.values()].map((n) => ({ ...n, ...(n.children ? { children: [...n.children] } : {}) })) }
  }

  /** Rebuilds a filesystem, or returns null when the stored tree is inconsistent. */
  static restore(data: FsSnapshot, now: () => number = Date.now): VirtualFs | null {
    if (data.nodes.length > LIMITS.nodes + 1) return null
    const fs = new VirtualFs(now)
    fs.nodes.clear()
    for (const n of data.nodes) {
      if (fs.nodes.has(n.id)) return null
      if (n.type === 'directory' ? !n.children : n.children) return null
      if (n.type === 'symlink' && !n.target) return null
      fs.nodes.set(n.id, { ...n, ...(n.children ? { children: [...n.children] } : {}) })
      fs.used += byteLength(n.content ?? '')
    }
    const root = fs.nodes.get(fs.rootId)
    if (!root || root.type !== 'directory' || root.parent !== null || fs.used > LIMITS.totalBytes) return null
    // Every node must be reachable exactly once, under a unique valid name.
    const seen = new Set<string>([root.id])
    const queue = [root]
    for (let dir = queue.pop(); dir; dir = queue.pop()) {
      const names = new Set<string>()
      for (const id of dir.children!) {
        const child = fs.nodes.get(id)
        if (!child || seen.has(id) || child.parent !== dir.id || names.has(child.name) || !VirtualFs.validName(child.name)) return null
        seen.add(id)
        names.add(child.name)
        if (child.type === 'directory') queue.push(child)
      }
    }
    if (seen.size !== fs.nodes.size) return null
    const numbers = data.nodes.map((n) => Number(n.id.slice(1)))
    if (numbers.some((n) => !Number.isSafeInteger(n))) return null
    fs.seq = Math.max(data.seq, ...numbers)
    return fs
  }

  static validName(name: string) {
    return name !== '' && name !== '.' && name !== '..' && !name.includes('/') && !name.includes('\0') && byteLength(name) <= LIMITS.nameLength
  }

  /* -------------------------------------------------------------- lookup */
  get root(): VNode {
    return this.nodes.get(this.rootId)!
  }
  get usedBytes() {
    return this.used
  }
  get nodeCount() {
    return this.nodes.size
  }
  get(id: string): VNode | undefined {
    return this.nodes.get(id)
  }
  parentOf(node: VNode): VNode {
    return node.parent === null ? node : this.nodes.get(node.parent)!
  }
  child(dir: VNode, name: string): VNode | undefined {
    for (const id of dir.children ?? []) {
      const n = this.nodes.get(id)
      if (n?.name === name) return n
    }
    return undefined
  }
  childrenOf(dir: VNode): VNode[] {
    return (dir.children ?? []).map((id) => this.nodes.get(id)!).filter(Boolean)
  }
  pathOf(node: VNode): string {
    const parts: string[] = []
    for (let n: VNode = node; n.parent !== null; n = this.nodes.get(n.parent)!) parts.unshift(n.name)
    return `/${parts.join('/')}`
  }
  /** Unchecked lookup by absolute path, for the UI and the validators (follows symlinks). */
  peek(path: string, follow = true): VNode | null {
    try {
      return this.walk(path, '/', null, follow).node
    } catch {
      return null
    }
  }
  sizeOf(node: VNode): number {
    if (node.type === 'directory') return 4096
    return byteLength(node.type === 'symlink' ? node.target! : (node.content ?? ''))
  }

  private walk(path: string, cwd: string, cred: Cred | null, follow: boolean, depth = 0): Located {
    if (path === '') throw new FsError('ENOENT', path)
    if (path.length > LIMITS.pathLength) throw new FsError('ENAMETOOLONG', path)
    if (depth > LIMITS.symlinkDepth) throw new FsError('ELOOP', path)
    let cur = this.root
    if (!path.startsWith('/') && cwd !== '/') {
      const start = this.walk(cwd, '/', null, true, depth + 1).node
      if (!start) throw new FsError('ENOENT', path)
      cur = start
    }
    const parts = path.split('/').filter(Boolean)
    const mustBeDir = path.endsWith('/')
    if (!parts.length) return { dir: this.root, name: '/', node: this.root }
    for (const [i, part] of parts.entries()) {
      const last = i === parts.length - 1
      if (cur.type !== 'directory') throw new FsError('ENOTDIR', path)
      if (cred && !allowed(cur, cred, 1)) throw new FsError('EACCES', path)
      if (part === '.' || part === '..') {
        if (part === '..') cur = this.parentOf(cur)
        if (last) return { dir: this.parentOf(cur), name: cur.name || '/', node: cur }
        continue
      }
      const child = this.child(cur, part)
      if (last) {
        if (child?.type === 'symlink' && (follow || mustBeDir)) return this.walk(child.target!, this.pathOf(cur), cred, true, depth + 1)
        if (child && mustBeDir && child.type !== 'directory') throw new FsError('ENOTDIR', path)
        return { dir: cur, name: part, node: child ?? null }
      }
      if (!child) throw new FsError('ENOENT', path)
      if (child.type === 'symlink') {
        const target = this.walk(child.target!, this.pathOf(cur), cred, true, depth + 1).node
        if (!target) throw new FsError('ENOENT', path)
        cur = target
      } else cur = child
    }
    throw new FsError('ENOENT', path)
  }

  /* --------------------------------------------------------------- reads */
  stat(path: string, a: Access, follow = true): VNode {
    const { node } = this.walk(path, a.cwd, a.cred, follow)
    if (!node) throw new FsError('ENOENT', path)
    return node
  }
  /** Like stat, but null when the path does not exist (other errors still throw). */
  find(path: string, a: Access, follow = true): VNode | null {
    try {
      return this.walk(path, a.cwd, a.cred, follow).node
    } catch (e) {
      if (e instanceof FsError && e.code === 'ENOENT') return null
      throw e
    }
  }
  list(node: VNode, a: Access): VNode[] {
    if (node.type !== 'directory') throw new FsError('ENOTDIR')
    if (!allowed(node, a.cred, 4)) throw new FsError('EACCES')
    return this.childrenOf(node)
  }
  readNode(node: VNode, a: Access): string {
    if (node.type === 'directory') throw new FsError('EISDIR')
    if (!allowed(node, a.cred, 4)) throw new FsError('EACCES')
    return node.content ?? ''
  }
  read(path: string, a: Access): string {
    return this.readNode(this.stat(path, a), a)
  }

  /* -------------------------------------------------------------- writes */
  private changed(event: FsEvent) {
    this.revision++
    this.onEvent(event)
  }
  private touchDir(dir: VNode) {
    dir.modifiedAt = this.now()
  }
  private requireDirWrite(dir: VNode, a: Access) {
    if (!allowed(dir, a.cred, 2) || !allowed(dir, a.cred, 1)) throw new FsError('EACCES')
  }
  /** Sticky directories (/tmp): only the owner of the entry, of the directory, or root may remove it. */
  private requireRemovable(node: VNode, a: Access) {
    const dir = this.parentOf(node)
    this.requireDirWrite(dir, a)
    if (dir.permissions & 0o1000 && a.cred.uid !== 0 && node.owner !== a.cred.name && dir.owner !== a.cred.name) throw new FsError('EPERM')
  }
  private depthOf(node: VNode) {
    let d = 0
    for (let n = node; n.parent !== null; n = this.nodes.get(n.parent)!) d++
    return d
  }
  private create(at: Located, type: NodeType, a: Access, mode: number, extra: Partial<VNode> = {}): VNode {
    if (at.node) throw new FsError('EEXIST')
    if (byteLength(at.name) > LIMITS.nameLength) throw new FsError('ENAMETOOLONG')
    if (!VirtualFs.validName(at.name)) throw new FsError('EINVAL')
    this.requireDirWrite(at.dir, a)
    if (this.nodes.size >= LIMITS.nodes || this.depthOf(at.dir) >= LIMITS.treeDepth) throw new FsError('ENOSPC')
    const t = this.now()
    const node: VNode = {
      id: `n${++this.seq}`,
      name: at.name,
      type,
      owner: a.cred.name,
      group: a.cred.groups[0] ?? a.cred.name,
      permissions: mode,
      createdAt: t,
      modifiedAt: t,
      parent: at.dir.id,
      ...(type === 'directory' ? { children: [] } : type === 'file' ? { content: '' } : {}),
      ...extra,
    }
    this.nodes.set(node.id, node)
    at.dir.children!.push(node.id)
    this.touchDir(at.dir)
    return node
  }
  private setContent(node: VNode, content: string) {
    const size = byteLength(content)
    const next = this.used - byteLength(node.content ?? '') + size
    if (size > LIMITS.fileBytes) throw new FsError('EFBIG')
    if (next > LIMITS.totalBytes) throw new FsError('ENOSPC')
    this.used = next
    node.content = content
    node.modifiedAt = this.now()
  }

  write(path: string, content: string, a: Access, append = false): VNode {
    const at = this.walk(path, a.cwd, a.cred, true)
    if (at.node) {
      if (at.node.type === 'directory') throw new FsError('EISDIR')
      if (!allowed(at.node, a.cred, 2)) throw new FsError('EACCES')
      if (at.node.special) return at.node
      this.setContent(at.node, append ? (at.node.content ?? '') + content : content)
      this.changed({ type: 'modify', path: this.pathOf(at.node), nodeType: 'file' })
      return at.node
    }
    if (path.endsWith('/')) throw new FsError('EISDIR')
    const node = this.create(at, 'file', a, 0o666 & ~a.umask)
    try {
      this.setContent(node, content)
    } finally {
      this.changed({ type: 'create', path: this.pathOf(node), nodeType: 'file' })
    }
    return node
  }

  mkdir(path: string, a: Access, mode?: number): VNode {
    const node = this.create(this.walk(path.replace(/(.)\/+$/, '$1'), a.cwd, a.cred, false), 'directory', a, mode ?? 0o777 & ~a.umask)
    this.changed({ type: 'create', path: this.pathOf(node), nodeType: 'directory' })
    return node
  }

  symlink(target: string, path: string, a: Access): VNode {
    if (!target) throw new FsError('ENOENT')
    const node = this.create(this.walk(path, a.cwd, a.cred, false), 'symlink', a, 0o777, { target })
    this.changed({ type: 'create', path: this.pathOf(node), nodeType: 'symlink' })
    return node
  }

  /** Creates an empty file or updates the modification time. */
  touch(path: string, a: Access, createMissing = true): VNode | null {
    const at = this.walk(path, a.cwd, a.cred, true)
    if (!at.node) return createMissing ? this.write(path, '', a) : null
    if (at.node.owner !== a.cred.name && !allowed(at.node, a.cred, 2)) throw new FsError('EACCES')
    at.node.modifiedAt = this.now()
    this.changed({ type: 'modify', path: this.pathOf(at.node), nodeType: at.node.type })
    return at.node
  }

  private detach(node: VNode) {
    const dir = this.parentOf(node)
    dir.children = dir.children!.filter((id) => id !== node.id)
    this.touchDir(dir)
  }

  /** Removes one entry. Directories must be empty. */
  remove(node: VNode, a: Access) {
    if (node.parent === null) throw new FsError('EPERM')
    this.requireRemovable(node, a)
    if (node.children?.length) throw new FsError('ENOTEMPTY')
    const path = this.pathOf(node)
    this.detach(node)
    this.nodes.delete(node.id)
    this.used -= byteLength(node.content ?? '')
    this.changed({ type: 'delete', path, nodeType: node.type })
  }

  isInside(node: VNode, ancestor: VNode): boolean {
    for (let n: VNode = node; ; n = this.nodes.get(n.parent)!) {
      if (n.id === ancestor.id) return true
      if (n.parent === null) return false
    }
  }

  /** Moves a node to a new full path. An existing file there is replaced. */
  rename(node: VNode, dest: string, a: Access) {
    const at = this.walk(dest.replace(/(.)\/+$/, '$1'), a.cwd, a.cred, false)
    this.requireRemovable(node, a)
    this.requireDirWrite(at.dir, a)
    if (at.node?.id === node.id) return
    if (this.isInside(at.dir, node)) throw new FsError('EINVAL')
    if (!VirtualFs.validName(at.name)) throw new FsError('EINVAL')
    if (at.node) {
      if (at.node.type === 'directory' && node.type !== 'directory') throw new FsError('EISDIR')
      if (at.node.type !== 'directory' && node.type === 'directory') throw new FsError('ENOTDIR')
      this.remove(at.node, a)
    }
    const from = this.pathOf(node)
    this.detach(node)
    node.name = at.name
    node.parent = at.dir.id
    at.dir.children!.push(node.id)
    this.touchDir(at.dir)
    this.changed({ type: 'move', path: this.pathOf(node), from, nodeType: node.type })
  }

  /** Copies one file's content to a new or existing file. */
  copyFile(source: VNode, dest: string, a: Access, keep = false): VNode {
    const content = this.readNode(source, a)
    const existed = this.find(dest, a)
    if (existed?.id === source.id) throw new FsError('EINVAL')
    const emit = this.onEvent
    this.onEvent = () => {}
    let node: VNode
    try {
      node = this.write(dest, content, a)
    } finally {
      this.onEvent = emit
    }
    if (!existed) node.permissions = keep ? source.permissions : source.permissions & ~a.umask & 0o777
    if (keep) {
      node.modifiedAt = source.modifiedAt
      if (a.cred.uid === 0) Object.assign(node, { owner: source.owner, group: source.group })
    }
    this.changed({ type: 'copy', path: this.pathOf(node), from: this.pathOf(source), nodeType: 'file' })
    return node
  }

  chmod(node: VNode, mode: number, a: Access) {
    if (a.cred.uid !== 0 && node.owner !== a.cred.name) throw new FsError('EPERM')
    const before = node.permissions
    node.permissions = mode & 0o7777
    this.changed({ type: 'chmod', path: this.pathOf(node), nodeType: node.type, before, after: node.permissions })
  }

  chown(node: VNode, owner: string | undefined, group: string | undefined, a: Access) {
    if (a.cred.uid !== 0) {
      // A normal user may only hand a file they own to another group they belong to.
      const onlyGroup = owner === undefined || owner === node.owner
      if (!onlyGroup || node.owner !== a.cred.name || (group !== undefined && !a.cred.groups.includes(group))) throw new FsError('EPERM')
    }
    if (owner !== undefined) node.owner = owner
    if (group !== undefined) node.group = group
    this.changed({ type: 'chown', path: this.pathOf(node), nodeType: node.type })
  }

  /** Used by userdel/groupdel: files of a deleted account show its number, as on a real system. */
  relabel(kind: 'owner' | 'group', from: string, to: string) {
    for (const n of this.nodes.values()) if (n[kind] === from) n[kind] = to
    this.revision++
  }

  /** Bytes used by a node and everything below it. */
  treeSize(node: VNode): number {
    let sum = this.diskSize(node)
    for (const c of this.childrenOf(node)) sum += this.treeSize(c)
    return sum
  }
  /** Disk usage in whole 4 KiB blocks, as reported by ls -s and du. */
  diskSize(node: VNode): number {
    if (node.type === 'symlink') return 0
    return Math.ceil(this.sizeOf(node) / 4096) * 4096
  }
}
