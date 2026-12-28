/**
 * Small synchronous SHA-256. Virtual passwords are fictional, but they are still never stored as plain text;
 * WebCrypto cannot be used because it is async and missing on plain-http origins.
 */
const K = new Uint32Array(64)
const H0 = new Uint32Array(8)
{
  let n = 0
  for (let c = 2; n < 64; c++) {
    let prime = true
    for (let d = 2; d * d <= c; d++) if (c % d === 0) { prime = false; break }
    if (!prime) continue
    if (n < 8) H0[n] = (Math.sqrt(c) % 1) * 2 ** 32
    K[n++] = (Math.cbrt(c) % 1) * 2 ** 32
  }
}

export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const length = Math.ceil((bytes.length + 9) / 64) * 64
  const data = new Uint8Array(length)
  data.set(bytes)
  data[bytes.length] = 0x80
  const view = new DataView(data.buffer)
  view.setUint32(length - 8, Math.floor((bytes.length * 8) / 2 ** 32))
  view.setUint32(length - 4, (bytes.length * 8) >>> 0)
  const h = Uint32Array.from(H0)
  const w = new Uint32Array(64)
  const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let p = 0; p < length; p += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(p + i * 4)
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15]!
      const b = w[i - 2]!
      w[i] = w[i - 16]! + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7]! + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))
    }
    const v = Uint32Array.from(h)
    for (let i = 0; i < 64; i++) {
      const [a, b, c, , e, f, g] = v as unknown as number[]
      const t1 = (v[7]! + (rot(e!, 6) ^ rot(e!, 11) ^ rot(e!, 25)) + ((e! & f!) ^ (~e! & g!)) + K[i]! + w[i]!) >>> 0
      const t2 = ((rot(a!, 2) ^ rot(a!, 13) ^ rot(a!, 22)) + ((a! & b!) ^ (a! & c!) ^ (b! & c!))) >>> 0
      v.copyWithin(1, 0, 7)
      v[4] = v[4]! + t1
      v[0] = t1 + t2
    }
    for (let i = 0; i < 8; i++) h[i] = h[i]! + v[i]!
  }
  return [...h].map((x) => x.toString(16).padStart(8, '0')).join('')
}
