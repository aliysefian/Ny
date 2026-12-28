import type { NodeType } from './types'

/** 0o755 → "rwxr-xr-x" (sticky and setuid/setgid bits included). */
export function modeString(mode: number): string {
  let s = ''
  for (const shift of [6, 3, 0]) {
    const b = (mode >> shift) & 7
    s += (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (b & 1 ? 'x' : '-')
  }
  const chars = [...s]
  if (mode & 0o4000) chars[2] = chars[2] === 'x' ? 's' : 'S'
  if (mode & 0o2000) chars[5] = chars[5] === 'x' ? 's' : 'S'
  if (mode & 0o1000) chars[8] = chars[8] === 'x' ? 't' : 'T'
  return chars.join('')
}

export const typeChar = (type: NodeType, special?: string) => (special ? 'c' : type === 'directory' ? 'd' : type === 'symlink' ? 'l' : '-')

export const octal = (mode: number) => mode.toString(8).padStart(3, '0')

/**
 * Applies a chmod MODE ("755", "u+x", "go-w,a+r", "u=rw") to the current bits.
 * Returns null when the mode cannot be parsed.
 */
export function applyMode(current: number, spec: string, isDir: boolean, umask = 0o022): number | null {
  if (/^[0-7]{1,4}$/.test(spec)) return parseInt(spec, 8)
  let mode = current
  for (const clause of spec.split(',')) {
    const m = /^([ugoa]*)((?:[-+=][rwxXst]*)+)$/.exec(clause)
    if (!m) return null
    const who = m[1] ? (m[1].includes('a') ? 'ugo' : m[1]) : ''
    for (const [, op, perms] of m[2]!.matchAll(/([-+=])([rwxXst]*)/g)) {
      let bits = 0
      if (perms!.includes('r')) bits |= 4
      if (perms!.includes('w')) bits |= 2
      if (perms!.includes('x') || (perms!.includes('X') && (isDir || mode & 0o111))) bits |= 1
      let mask = 0
      let special = 0
      for (const w of who || 'ugo') {
        const shift = w === 'u' ? 6 : w === 'g' ? 3 : 0
        mask |= bits << shift
        if (perms!.includes('s') && w === 'u') special |= 0o4000
        if (perms!.includes('s') && w === 'g') special |= 0o2000
      }
      if (perms!.includes('t') && (who === '' || who.includes('o'))) special |= 0o1000
      // Without u/g/o/a the umask decides which bits may change, exactly like chmod +w.
      if (!who) mask &= ~umask
      mask |= special
      if (op === '+') mode |= mask
      else if (op === '-') mode &= ~mask
      else {
        for (const w of who || 'ugo') mode &= ~(7 << (w === 'u' ? 6 : w === 'g' ? 3 : 0))
        mode |= mask
      }
    }
  }
  return mode
}
