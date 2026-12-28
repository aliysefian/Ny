import { useCallback, useEffect } from 'react'
import { buildMachine } from '../curriculum/build'
import { useMachine } from '../components/useTerminal'
import { Workbench } from '../components/Workbench'
import { lab, useLabState } from '../storage/store'
import { Damaged, Loading } from './shared'

/** Free sandbox. `insert` puts a command from the reference on the line; it is never run automatically. */
export function PracticeMode({ insert, onInserted }: { insert: string | null; onInserted: () => void }) {
  const build = useCallback(() => buildMachine(), [])
  const machine = useMachine('practice', build)
  const { settings } = useLabState()
  const term = machine.lab?.term
  useEffect(() => {
    if (!term || insert === null) return
    term.insert(insert)
    onInserted()
  }, [term, insert, onInserted])
  if (!machine.lab) return <Loading />
  return (
    <Workbench
      term={machine.lab.term}
      last={machine.last}
      onDismiss={machine.dismiss}
      assist
      onReset={() => void machine.reset()}
      resetText="همهٔ فایل‌ها، کاربرها و تاریخچهٔ این رایانهٔ تمرینی پاک می‌شود و رایانه به حالت اول برمی‌گردد. پیشرفت درس‌ها و چالش‌ها باقی می‌ماند."
      notice={
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          {machine.lab.damaged && <Damaged />}
          <label className="inline-flex min-h-9 items-center gap-2"><input type="checkbox" checked={settings.assist} onChange={(e) => lab.setSettings({ assist: e.target.checked })} />توضیح فارسی خطاها</label>
          <p className="text-muted">هر دستوری را آزادانه امتحان کن؛ این رایانه واقعی نیست و خودکار ذخیره می‌شود. رمز فرضی: <code>student</code></p>
        </div>
      }
    />
  )
}
