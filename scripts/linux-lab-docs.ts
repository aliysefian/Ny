// Writes docs/linux-lab/COMMANDS.md and CURRICULUM.md from the command registry and the curriculum.
import { writeFileSync } from 'node:fs'
import { commandsDoc, curriculumDoc } from './lib/linux-lab-docs'

writeFileSync('docs/linux-lab/COMMANDS.md', commandsDoc())
writeFileSync('docs/linux-lab/CURRICULUM.md', curriculumDoc())
console.log('docs/linux-lab: COMMANDS.md, CURRICULUM.md')
