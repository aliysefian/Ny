import type { CommandDef, OptionSpec } from './types'

interface Parsed {
  names: string[]
  arg?: string
}

/** "-n, --lines=N" → names [n, lines], arg N. "-name PATTERN" → names [name], arg PATTERN. */
export function parseFlags(spec: OptionSpec): Parsed {
  let arg: string | undefined
  const names = spec.flags.split(', ').map((f) => {
    const m = /^(--?[\w?-]+)(?:[= ](.+))?$/.exec(f)
    if (!m) throw new Error(`bad option spec ${spec.flags}`)
    if (m[2]) arg = m[2]
    return m[1]!.replace(/^--?/, '')
  })
  return { names, arg }
}

/** Parsed options: every alias of a given option resolves to the same value. */
export class Options {
  private values = new Map<string, string | true>()
  set(names: string[], value: string | true) {
    for (const n of names) this.values.set(n, value)
  }
  has(name: string) {
    return this.values.has(name)
  }
  get(name: string): string | undefined {
    const v = this.values.get(name)
    return v === true ? undefined : v
  }
}

export type OptionError = { kind: 'bad-option' | 'unsupported-option' | 'missing-argument'; option: string; message: string }

/** GNU-style parsing: clusters (-la), attached values (-n5), --long=value, "--" and options after operands. */
export function parseOptions(def: CommandDef, args: string[]): { o: Options; rest: string[] } | OptionError {
  const o = new Options()
  const rest: string[] = []
  const specs = (def.options ?? []).map(parseFlags)
  const byName = new Map(specs.flatMap((s) => s.names.map((n) => [n, s] as const)))
  const missing = (option: string, long: boolean): OptionError => ({
    kind: 'missing-argument',
    option,
    message: long ? `option '${option}' requires an argument` : `option requires an argument -- '${option.slice(1)}'`,
  })
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    if (a === '--') {
      rest.push(...args.slice(i + 1))
      break
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=')
      const name = a.slice(2, eq < 0 ? undefined : eq)
      if (name === 'help') {
        o.set(['help'], true)
        continue
      }
      const spec = byName.get(name)
      if (!spec || name.length < 2) return { kind: 'bad-option', option: `--${name}`, message: `unrecognized option '--${name}'` }
      if (!spec.arg) o.set(spec.names, true)
      else {
        const value = eq >= 0 ? a.slice(eq + 1) : args[++i]
        if (value === undefined) return missing(`--${name}`, true)
        o.set(spec.names, value)
      }
    } else if (a.startsWith('-') && a.length > 1) {
      if (def.numeric && /^-\d+$/.test(a)) {
        o.set(byName.get(def.numeric)!.names, a.slice(1))
        continue
      }
      if (def.operand?.test(a)) {
        rest.push(a)
        continue
      }
      for (let j = 1; j < a.length; j++) {
        const c = a[j]!
        const spec = byName.get(c)
        if (!spec) {
          if (def.unsupported?.includes(c)) return { kind: 'unsupported-option', option: `-${c}`, message: `option '-${c}' is not supported in this simulator` }
          return { kind: 'bad-option', option: `-${c}`, message: `invalid option -- '${c}'` }
        }
        if (!spec.arg) o.set(spec.names, true)
        else {
          const value = a.slice(j + 1) || args[++i]
          if (value === undefined) return missing(`-${c}`, false)
          o.set(spec.names, value)
          break
        }
      }
    } else rest.push(a)
  }
  return { o, rest }
}

const optionLines = (def: CommandDef) => {
  const rows: [string, string][] = (def.options ?? []).map((s) => [s.flags.startsWith('--') ? `    ${s.flags}` : s.flags, s.en])
  if (!def.builtin && !rows.some(([f]) => f.trim() === '--help')) rows.push(['    --help', 'display this help and exit'])
  return rows.map(([f, d]) => `  ${f.padEnd(24)} ${d}`)
}

const NOTE = 'Simulator note: only the options listed here are supported.'

export function helpText(def: CommandDef): string {
  if (def.builtin) {
    return [`${def.name}: ${def.usage[0]}`, `    ${def.summary}`, ...(def.description ? ['', `    ${def.description}`] : []), ...((def.options ?? []).length ? ['', '    Options:', ...optionLines(def).map((l) => `    ${l}`)] : []), ''].join('\n')
  }
  return [
    ...def.usage.map((u, i) => `${i ? '   or:' : 'Usage:'} ${u}`),
    `${def.summary}.`,
    ...(def.description ? ['', def.description] : []),
    '',
    ...optionLines(def),
    '',
    NOTE,
    '',
  ].join('\n')
}

export function manText(def: CommandDef): string {
  const title = `${def.name.toUpperCase()}(1)`
  const indent = (s: string) => s.split('\n').map((l) => (l ? `       ${l}` : l)).join('\n')
  const section = (name: string, body: string) => `${name}\n${indent(body)}\n`
  return [
    `${title.padEnd(26)}User Commands${title.padStart(26)}`,
    '',
    section('NAME', `${def.name} - ${def.summary[0]!.toLowerCase()}${def.summary.slice(1)}`),
    section('SYNOPSIS', def.usage.join('\n')),
    section('DESCRIPTION', [def.description ?? `${def.summary}.`, ...(def.options ?? []).flatMap((s) => ['', s.flags, `       ${s.en}`])].join('\n')),
    section('EXAMPLES', def.examples.map((e) => e.cmd).join('\n')),
    section('EXIT STATUS', def.exitStatus ?? '0 on success, greater than 0 if an error occurs.'),
    ...(def.related.length ? [section('SEE ALSO', def.related.map((r) => `${r}(1)`).join(', '))] : []),
    section('NOTES', NOTE),
  ].join('\n')
}
