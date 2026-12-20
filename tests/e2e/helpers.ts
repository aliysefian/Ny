import { expect, type Page } from '@playwright/test'

/** Collects console errors/warnings and uncaught exceptions; call `expectClean()` at the end of a test. */
export function watchConsole(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    // Playwright's trace snapshotter injects a script into every frame, which Chrome reports for the
    // script-less sandboxed preview iframe of the HTML playground (present in the prerendered HTML). Not an app error.
    if (/Blocked script execution in 'about:srcdoc'/.test(m.text())) return
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()} [${page.url()}]`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`))
  return { expectClean: () => expect(problems).toEqual([]) }
}

export const hasHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
