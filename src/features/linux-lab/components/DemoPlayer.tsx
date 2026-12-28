import { Play, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { toPersianDigits } from '@/lib/persian'
import { buildMachine } from '../curriculum/build'
import type { Lesson } from '../curriculum/types'
import { runLine } from '../engine/driver'
import type { Machine } from '../engine/machine'
import { useLabState } from '../storage/store'
import { AnsiText } from './AnsiText'
import { Mixed } from './RichText'

interface Shown {
  prompt: string
  command: string
  output: string
  fa: string
}
function demoMachine(lesson: Lesson) {
  const m = buildMachine(lesson.environment)
  m.cols = 60
  return m
}

/** Plays the demo of a lesson on its own computer: the output is really computed, the student's files stay untouched. */
export function DemoPlayer({ lesson }: { lesson: Lesson }) {
  const [machine, setMachine] = useState<Machine | null>(null)
  const [shown, setShown] = useState<Shown[]>([])
  const { settings } = useLabState()
  const next = lesson.demo[shown.length]
  const step = () => {
    if (!next) return
    const m = machine ?? demoMachine(lesson)
    setMachine(m)
    const prompt = m.promptText
    const { output } = runLine(m, next.run)
    setShown([...shown, { prompt, command: typeof next.run === 'string' ? next.run : next.run.run, output, fa: next.fa }])
  }
  return (
    <div className="space-y-2" data-testid="demo">
      {shown.length > 0 && (
        <ol className="term space-y-2 rounded-md border border-line-strong p-2" data-scheme={settings.terminalTheme === 'light' ? 'light' : 'dark'} style={{ '--t-size': '13px' } as React.CSSProperties} aria-live="polite">
          {shown.map((s, i) => (
            <li key={i}>
              <div className="term-text"><AnsiText text={`\u001b[1;32m${s.prompt}\u001b[0m${s.command}\n${s.output.replace('\u001b[H\u001b[2J', '').replace(/\n$/, '')}`} /></div>
              <p className="mt-1 border-s-2 border-[var(--t-3)] ps-2 text-sm leading-7"><Mixed>{s.fa}</Mixed></p>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        {next && <Button variant="secondary" size="sm" onClick={step}><Play aria-hidden />{shown.length ? `گام بعدی (${toPersianDigits(shown.length + 1)} از ${toPersianDigits(lesson.demo.length)})` : 'نمایش گام‌به‌گام'}</Button>}
        {shown.length > 0 && <Button variant="ghost" size="sm" onClick={() => { setShown([]); setMachine(null) }}><RotateCcw aria-hidden />از اول</Button>}
      </div>
    </div>
  )
}
