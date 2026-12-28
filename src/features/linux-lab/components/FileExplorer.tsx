import { ChevronDown, ChevronLeft, FileText, Folder, FolderOpen, House, Link2, Lock, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatBytes } from '@/lib/persian'
import { cn } from '@/lib/utils'
import { allowed, joinPath } from '../engine/fs'
import { modeString, typeChar } from '../engine/perms'
import type { ExecRecord, VNode } from '../engine/types'
import { collate } from '../engine/util'
import type { TerminalController } from '../terminal/controller'
import { useTerminal } from './useTerminal'

const quote = (p: string) => (/^[\w./~-]+$/.test(p) ? p : `'${p.replace(/'/g, "'\\''")}'`)

/** Read-only view of the virtual files as the current user sees them. Changes are made with commands. */
export function FileExplorer({ term, record }: { term: TerminalController; record: ExecRecord | null }) {
  useTerminal(term)
  const { machine } = term
  const { fs, session } = machine
  const home = session.env.HOME ?? '/'
  const [fromRoot, setFromRoot] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const { cred } = machine.access()
  const outside = !(session.cwd === home || session.cwd.startsWith(`${home}/`))
  const top = fromRoot || outside || !fs.peek(home) ? '/' : home
  const changed = new Set(record?.events.filter((e) => e.type !== 'delete').map((e) => e.path))
  const node = selected ? fs.peek(selected, false) : null

  const row = (n: VNode, path: string, depth: number) => {
    const dir = n.type === 'directory'
    const here = path === session.cwd
    const onWay = session.cwd.startsWith(path === '/' ? '/' : `${path}/`)
    const expanded = dir && (open[path] ?? (depth === 0 || here || onWay))
    const locked = !allowed(n, cred, 4) || (dir && !allowed(n, cred, 1))
    const children = expanded && !locked ? fs.childrenOf(n).filter((c) => hidden || !c.name.startsWith('.')).sort((a, b) => collate(a.name, b.name)) : []
    const Icon = dir ? (expanded ? FolderOpen : Folder) : n.type === 'symlink' ? Link2 : FileText
    return (
      <li key={path}>
        <button
          type="button"
          aria-expanded={dir ? expanded : undefined}
          aria-current={here ? 'location' : undefined}
          className={cn('flex min-h-8 w-full items-center gap-1.5 rounded-sm px-1.5 text-start text-sm hover:bg-primary-soft', selected === path && 'bg-primary-soft', here && 'font-bold text-primary-dark', changed.has(path) && 'lab-flash')}
          onClick={() => {
            setSelected(path)
            if (dir) setOpen({ ...open, [path]: !expanded })
          }}
        >
          {dir ? expanded ? <ChevronDown aria-hidden className="size-3.5 shrink-0" /> : <ChevronLeft aria-hidden className="size-3.5 shrink-0" /> : <span className="w-3.5 shrink-0" />}
          <Icon aria-hidden className={cn('size-4 shrink-0', dir ? 'text-primary' : 'text-muted')} />
          <bdi dir="ltr" className={cn('font-mono break-all', n.name.startsWith('.') && 'text-muted italic')}>{path === home ? `~ (${n.name})` : n.name || '/'}</bdi>
          {locked && <Lock role="img" aria-label="اجازهٔ دسترسی نداری" className="size-3.5 shrink-0 text-muted" />}
          {here && <span className="ms-auto inline-flex shrink-0 items-center gap-1 text-xs font-medium"><MapPin aria-hidden className="size-3.5" />این‌جایی</span>}
        </button>
        {expanded && !locked && (
          <ul className="ms-3 border-s border-line ps-1">
            {children.length ? children.map((c) => row(c, joinPath(path, c.name), depth + 1)) : <li className="px-2 py-1 text-xs text-muted">خالی</li>}
          </ul>
        )}
      </li>
    )
  }

  const root = fs.peek(top)!
  return (
    <div className="flex min-h-0 flex-col gap-2" data-testid="explorer">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <label className="inline-flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />فایل‌های مخفی</label>
        <label className="inline-flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={top === '/'} disabled={outside} onChange={(e) => setFromRoot(e.target.checked)} />از ریشه (<bdi dir="ltr">/</bdi>)</label>
      </div>
      <ul aria-label="فایل‌های رایانهٔ مجازی">{row(root, top, 0)}</ul>
      {node && selected && (
        <div className="rounded-sm border border-line bg-bg p-2 text-sm">
          <p className="ltr flex items-center gap-1 break-all">{selected === home && <House aria-hidden className="size-3.5" />}{selected}</p>
          <p className="ltr text-xs text-muted">{typeChar(node.type)}{modeString(node.permissions)} {node.owner} {node.group}</p>
          {node.type === 'symlink' && <p className="ltr text-xs">→ {node.target}</p>}
          {node.type === 'file' && (
            <>
              <p className="text-xs text-muted">{formatBytes(fs.sizeOf(node))}</p>
              {allowed(node, cred, 4) ? (
                <pre tabIndex={0} aria-label={`محتوای ${node.name}`} className="mt-1 max-h-40 overflow-auto rounded-xs bg-surface p-2 text-xs whitespace-pre-wrap">{node.content?.startsWith('\u007f') ? '(فایل برنامه)' : node.content?.slice(0, 4000) || '(خالی)'}</pre>
              ) : (
                <p className="text-xs text-danger">کاربر {machine.user} اجازهٔ خواندن این فایل را ندارد.</p>
              )}
            </>
          )}
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => term.insert(`${term.getState().input.replace(/\s*$/, (x) => x || (term.getState().input ? ' ' : ''))}${quote(selected.startsWith(`${session.cwd}/`) ? selected.slice(session.cwd.length + 1) : selected)}`)}>
            نوشتن نام در ترمینال
          </Button>
        </div>
      )}
    </div>
  )
}
