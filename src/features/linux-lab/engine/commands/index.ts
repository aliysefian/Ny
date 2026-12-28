import type { CommandDef } from '../types'
import { fileCommands } from './files'
import { networkCommands } from './network'
import { sessionCommands } from './session'
import { shellCommands } from './shell'
import { systemCommands } from './system'
import { textCommands } from './text'
import { userCommands } from './users'

/** The single source of truth: behaviour, options, --help, man pages and the Persian reference all come from these definitions. */
export const commands: CommandDef[] = [...sessionCommands, ...fileCommands, ...textCommands, ...userCommands, ...systemCommands, ...shellCommands, ...networkCommands]

const byName = new Map(commands.map((c) => [c.name, c]))
// `[ expr ]` is `test` under another name; it is not listed separately.
byName.set('[', { ...byName.get('test')!, name: '[' })
export const getCommand = (name: string): CommandDef | undefined => byName.get(name)
