import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { commandsDoc, curriculumDoc } from '../../../scripts/lib/linux-lab-docs'

it.each([['COMMANDS.md', commandsDoc], ['CURRICULUM.md', curriculumDoc]] as const)('%s matches the code (npx tsx scripts/linux-lab-docs.ts)', (file, build) => {
  expect(readFileSync(`docs/linux-lab/${file}`, 'utf8')).toBe(build())
})
