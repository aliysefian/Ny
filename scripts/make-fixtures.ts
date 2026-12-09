/** Builds .fixture/ = real content + test-only extras (fake videos, a tiny PDF). Never shipped. */
import { cpSync, existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

export function makeFixtures(root = process.cwd()) {
  const out = resolve(root, '.fixture')
  rmSync(out, { recursive: true, force: true })
  cpSync(resolve(root, 'content'), resolve(out, 'content'), { recursive: true })
  cpSync(resolve(root, 'public'), resolve(out, 'public'), { recursive: true })
  const extra = resolve(root, 'tests/fixtures/extra')
  if (existsSync(extra)) cpSync(extra, out, { recursive: true })
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('fixtures →', makeFixtures())
}
