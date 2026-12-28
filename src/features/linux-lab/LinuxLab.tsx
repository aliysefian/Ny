import { lazy, Suspense, useSyncExternalStore } from 'react'

const LabApp = lazy(() => import('./LabApp'))
const nothing = () => () => {}

/**
 * Entry point. The lab depends on this browser's storage, so prerendered HTML holds only this short introduction;
 * the simulator, the curriculum and the terminal are downloaded when the page is opened in a browser.
 */
export default function LinuxLab() {
  const inBrowser = useSyncExternalStore(nothing, () => true, () => false)
  const intro = (
    <div className="min-h-[60vh] space-y-3 leading-8">
      <p role="status" className="text-muted">آزمایشگاه لینوکس آماده می‌شود…</p>
      <p>در این آزمایشگاه یک ترمینال لینوکس شبیه‌سازی‌شده داری: دستورهای کتاب مثل <code>ls</code>، <code>cd</code>، <code>mkdir</code>، <code>nano</code>، <code>sudo</code> و <code>su</code> را با درس‌های گام‌به‌گام یاد می‌گیری، در چالش‌ها تمرین می‌کنی و در آزمون خودت را می‌سنجی.</p>
    </div>
  )
  return inBrowser ? <Suspense fallback={intro}><LabApp /></Suspense> : intro
}
