import { ChevronDown, ChevronUp, Lightbulb, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { VisualKind } from '../curriculum/types'
import { lab, useLabState } from '../storage/store'
import type { TerminalController } from '../terminal/controller'
import { CommandReference } from './CommandReference'
import { FileExplorer } from './FileExplorer'
import { Mixed } from './RichText'
import { Terminal } from './Terminal'
import type { LastRun } from './useTerminal'
import { VisualExplainer } from './VisualExplainer'

interface Props {
  term: TerminalController
  last: LastRun | null
  /** Side panel: lesson, challenge or exam paper. */
  guide?: ReactNode
  guideLabel?: string
  /** Persian explanations of errors. Off in exams. */
  assist: boolean
  onDismiss: () => void
  /** Only the file explorer: no pictures, no reference (exams). */
  bare?: boolean
  visual?: VisualKind
  onReset: () => void
  resetText: string
  notice?: ReactNode
}
type Tab = 'guide' | 'terminal' | 'files'
type Tool = 'files' | 'visual' | 'reference'

/** Everything outside `ref` stops reacting while the lab covers the page. */
function useCover(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    if (!active) return
    const muted: HTMLElement[] = []
    for (let el = ref.current; el && el !== document.body; el = el.parentElement)
      for (const other of el.parentElement?.children ?? []) if (other !== el && other instanceof HTMLElement && !other.inert) muted.push(other)
    for (const el of muted) el.inert = true
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    return () => {
      for (const el of muted) el.inert = false
      document.documentElement.style.overflow = overflow
    }
  }, [ref, active])
}

/** Shared frame of all modes: guide, terminal and tools; three tabs on small screens. */
export function Workbench({ term, last, guide, guideLabel = 'درس', assist, onDismiss, bare, visual, onReset, resetText, notice }: Props) {
  const { settings } = useLabState()
  const [tab, setTab] = useState<Tab>(guide ? 'guide' : 'terminal')
  const [tool, setTool] = useState<Tool>(visual ? 'visual' : 'files')
  const [command, setCommand] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [asking, setAsking] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  useCover(root, expanded)
  const record = last?.record ?? null
  const explanation = assist && settings.assist ? last?.explanation : null
  const tryCommand = (cmd: string) => {
    if (term.insert(cmd)) setTab('terminal')
  }

  const drag = (e: React.PointerEvent) => {
    const box = grid.current!.getBoundingClientRect()
    const move = (ev: PointerEvent) => lab.setSettings({ split: Math.round(Math.min(65, Math.max(20, ((box.right - ev.clientX) / box.width) * 100))) })
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    e.preventDefault()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  const tabs: [Tab, string][] = [...(guide ? [['guide', guideLabel] as [Tab, string]] : []), ['terminal', 'ترمینال'], ['files', bare ? 'فایل‌ها' : 'فایل‌ها و ابزار']]
  const tools: [Tool, string][] = bare ? [['files', 'فایل‌ها']] : [['files', 'فایل‌ها'], ['visual', 'نمای دیداری'], ['reference', 'مرجع']]
  const only = (t: Tab) => tab !== t && 'max-lg:hidden'

  return (
    <div ref={root} className={cn('flex flex-col gap-2', expanded ? 'fixed inset-0 z-50 h-dvh bg-bg p-2' : 'lg:h-[clamp(34rem,calc(100dvh-7rem),60rem)]')} data-testid="workbench" data-expanded={expanded}>
      {notice}
      <div role="group" aria-label="بخش‌ها" className="grid auto-cols-fr grid-flow-col gap-1 rounded-md border border-line bg-surface p-1 lg:hidden">
        {tabs.map(([t, label]) => (
          <button key={t} type="button" aria-pressed={tab === t} className={cn('min-h-11 rounded-sm text-sm font-bold', tab === t ? 'bg-primary text-primary-fg' : 'text-ink')} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>
      <div ref={grid} className="flex min-h-0 flex-1 max-lg:flex-col">
        {guide && (
          <>
            <div tabIndex={0} role="region" aria-label={guideLabel} className={cn('min-w-0 overflow-y-auto rounded-md border border-line bg-surface p-4 lg:w-[var(--split)] lg:shrink-0', only('guide'))} style={{ '--split': `${settings.split}%` } as React.CSSProperties}>
              {guide}
            </div>
            <div
              role="separator"
              aria-label="اندازهٔ بخش راهنما"
              aria-orientation="vertical"
              aria-valuenow={settings.split}
              aria-valuemin={20}
              aria-valuemax={65}
              tabIndex={0}
              className="mx-0.5 w-2 shrink-0 cursor-col-resize touch-none rounded-sm hover:bg-primary-soft max-lg:hidden"
              onPointerDown={drag}
              onKeyDown={(e) => {
                // The guide is on the right, so moving the edge left makes it wider.
                const by = e.key === 'ArrowLeft' ? 3 : e.key === 'ArrowRight' ? -3 : 0
                if (!by) return
                e.preventDefault()
                lab.setSettings({ split: Math.min(65, Math.max(20, settings.split + by)) })
              }}
            />
          </>
        )}
        <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col gap-2', tab === 'guide' && 'max-lg:hidden')}>
          <Terminal
            term={term}
            expanded={expanded}
            onExpand={() => setExpanded(!expanded)}
            className={cn('lg:flex-1', expanded ? 'flex-1' : 'max-lg:h-[min(34rem,68dvh)]', only('terminal'))}
            actions={<button type="button" className="term-btn" aria-label="شروع دوباره" title="شروع دوباره" onClick={() => setAsking(true)}><RotateCcw aria-hidden className="size-4" /></button>}
          />
          <div role="status" className={cn(only('terminal'), !explanation && 'hidden')}>
            {explanation && (
              <div className="flex max-h-44 gap-2 overflow-y-auto rounded-md border border-accent bg-accent-soft p-3 text-sm leading-7" data-testid="assist" data-code={explanation.code}>
                <Lightbulb aria-hidden className="mt-1 size-5 shrink-0 text-accent-ink" />
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold">{explanation.title}</p>
                  <p><Mixed>{explanation.text}</Mixed></p>
                  {explanation.suggestion && (
                    <Button variant="secondary" size="sm" className="mt-1 max-w-full" onClick={() => term.insert(explanation.suggestion!)}>
                      نوشتن در ترمینال: <code className="truncate">{explanation.suggestion}</code>
                    </Button>
                  )}
                </div>
                <button type="button" aria-label="بستن توضیح" className="grid size-8 shrink-0 place-items-center rounded-sm hover:bg-surface" onClick={onDismiss}><X aria-hidden className="size-4" /></button>
              </div>
            )}
          </div>
          <div className={cn('flex min-h-0 flex-col rounded-md border border-line bg-surface', settings.toolsOpen && 'lg:h-[38%]', only('files'))}>
            <div className="flex items-center gap-1 border-b border-line p-1">
              {tools.map(([t, label]) => (
                <button key={t} type="button" aria-pressed={tool === t} className={cn('min-h-9 rounded-sm px-3 text-sm', tool === t ? 'bg-primary-soft font-bold text-primary-dark' : 'text-muted hover:text-ink')} onClick={() => { setTool(t); lab.setSettings({ toolsOpen: true }) }}>{label}</button>
              ))}
              <button type="button" className="ms-auto grid size-9 place-items-center rounded-sm text-muted hover:bg-primary-soft max-lg:hidden" aria-label={settings.toolsOpen ? 'جمع کردن ابزارها' : 'باز کردن ابزارها'} aria-expanded={settings.toolsOpen} onClick={() => lab.setSettings({ toolsOpen: !settings.toolsOpen })}>
                {settings.toolsOpen ? <ChevronDown aria-hidden className="size-4" /> : <ChevronUp aria-hidden className="size-4" />}
              </button>
            </div>
            <div tabIndex={0} role="region" aria-label="ابزارها" className={cn('min-h-0 flex-1 overflow-y-auto p-3', !settings.toolsOpen && 'lg:hidden')}>
              {tool === 'files' && <FileExplorer term={term} record={record} />}
              {tool === 'visual' && <VisualExplainer term={term} record={record} fallback={visual} />}
              {tool === 'reference' && <CommandReference compact selected={command} onSelect={setCommand} onTry={tryCommand} />}
            </div>
          </div>
        </div>
      </div>
      <Confirm open={asking} onOpenChange={setAsking} title="شروع دوباره؟" text={resetText} action="بله، از اول" onConfirm={onReset} />
    </div>
  )
}

export function Confirm({ open, onOpenChange, title, text, action, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; text: string; action: string; onConfirm: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-1/2 left-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-1/2 rounded-lg p-6">
        <DialogTitle className="pe-10 text-lg font-extrabold">{title}</DialogTitle>
        <DialogDescription className="mt-2 leading-8 text-muted">{text}</DialogDescription>
        <div className="mt-4 flex flex-wrap gap-2">
          <DialogClose asChild><Button variant="danger" onClick={onConfirm}>{action}</Button></DialogClose>
          <DialogClose asChild><Button variant="secondary">انصراف</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
