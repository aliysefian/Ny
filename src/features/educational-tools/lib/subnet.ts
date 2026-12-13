import { toLatinDigits } from '@/lib/persian'

export interface SubnetInfo {
  address: string
  cidr: number
  mask: string
  wildcard: string
  network: string
  broadcast: string | null
  firstHost: string
  lastHost: string
  totalAddresses: number
  usableHosts: number
  maskBinary: string
  /** Extra explanation for special prefixes. */
  note?: string
}

export type SubnetResult = { ok: true; info: SubnetInfo } | { ok: false; error: string }

const toInt = (parts: number[]) => (((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0)
export const intToIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')

export function parseIPv4(text: string): number | null {
  const parts = text.split('.')
  if (parts.length !== 4) return null
  const nums: number[] = []
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null
    const n = Number(p)
    if (n > 255) return null
    nums.push(n)
  }
  return toInt(nums)
}

/** Returns the prefix length of a contiguous dotted mask, or null. */
export function maskToCidr(mask: string): number | null {
  const n = parseIPv4(mask)
  if (n === null) return null
  const bin = n.toString(2).padStart(32, '0')
  if (!/^1*0*$/.test(bin)) return null
  return bin.indexOf('0') === -1 ? 32 : bin.indexOf('0')
}

const maskInt = (cidr: number) => (cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0)

/** Accepts "192.168.1.10/24" or "192.168.1.10 255.255.255.0" (Persian digits allowed). */
export function calculateSubnet(raw: string): SubnetResult {
  const text = toLatinDigits(raw).trim().replace(/\s+/g, ' ')
  if (!text) return { ok: false, error: 'آدرس را وارد کن؛ مثلاً 192.168.1.10/24' }
  let ipText: string
  let cidr: number
  if (text.includes('/')) {
    const [ip, prefix, ...extra] = text.split('/')
    if (extra.length || !/^\d{1,2}$/.test((prefix ?? '').trim())) return { ok: false, error: 'بعد از / باید عددی بین ۰ تا ۳۲ بنویسی.' }
    ipText = (ip ?? '').trim()
    cidr = Number(prefix)
    if (cidr > 32) return { ok: false, error: 'عدد بعد از / نباید بیشتر از ۳۲ باشد.' }
  } else if (text.includes(' ')) {
    const [ip, mask] = text.split(' ')
    ipText = ip ?? ''
    const c = maskToCidr(mask ?? '')
    if (c === null) return { ok: false, error: 'ماسک معتبر نیست. در ماسک درست، ابتدا همهٔ بیت‌ها یک و بعد همه صفر هستند (مثل 255.255.255.0).' }
    cidr = c
  } else return { ok: false, error: 'ماسک یا طول پیشوند را هم بنویس؛ مثلاً 192.168.1.10/24' }

  const ip = parseIPv4(ipText)
  if (ip === null) return { ok: false, error: 'آدرس IPv4 معتبر نیست. هر چهار بخش باید عددی بین ۰ تا ۲۵۵ باشد.' }

  const mask = maskInt(cidr)
  const network = (ip & mask) >>> 0
  const wildcard = (~mask) >>> 0
  const broadcast = (network | wildcard) >>> 0
  const total = 2 ** (32 - cidr)

  let firstHost: number
  let lastHost: number
  let usable: number
  let note: string | undefined
  let hasBroadcast: boolean
  if (cidr === 32) {
    firstHost = lastHost = network
    usable = 1
    hasBroadcast = false
    note = 'در ‎/32‎ فقط یک آدرس داریم که یک دستگاه مشخص را نشان می‌دهد (مثلاً آدرس loopback یا یک مسیر خاص). آدرس شبکه و پخش ندارد.'
  } else if (cidr === 31) {
    firstHost = network
    lastHost = broadcast
    usable = 2
    hasBroadcast = false
    note = 'در ‎/31‎ دو آدرس داریم که طبق RFC 3021 هر دو برای دستگاه‌ها قابل‌استفاده‌اند (معمولاً برای اتصال نقطه‌به‌نقطهٔ دو مسیریاب). آدرس پخش جدا ندارد.'
  } else {
    firstHost = network + 1
    lastHost = broadcast - 1
    usable = total - 2
    hasBroadcast = true
    if (cidr === 0) note = 'در ‎/0‎ همهٔ آدرس‌های IPv4 در یک «شبکه» قرار می‌گیرند؛ معمولاً برای مسیر پیش‌فرض استفاده می‌شود.'
  }

  return {
    ok: true,
    info: {
      address: intToIp(ip),
      cidr,
      mask: intToIp(mask),
      wildcard: intToIp(wildcard),
      network: intToIp(network),
      broadcast: hasBroadcast ? intToIp(broadcast) : null,
      firstHost: intToIp(firstHost),
      lastHost: intToIp(lastHost),
      totalAddresses: total,
      usableHosts: usable,
      maskBinary: mask.toString(2).padStart(32, '0').replace(/(.{8})(?=.)/g, '$1.'),
      note,
    },
  }
}

/** "192.168.1.10" → "11000000.10101000.00000001.00001010" */
export const ipToBinary = (ip: string) =>
  ip
    .split('.')
    .map((o) => Number(o).toString(2).padStart(8, '0'))
    .join('.')

export interface SubnetStep {
  title: string
  /** Plain Persian explanation. */
  text: string
  /** Aligned LTR monospace rows (label + binary/dotted value). */
  rows?: { label: string; value: string }[]
}

/** Step-by-step working behind a SubnetInfo, for students. */
export function explainSubnet(info: SubnetInfo): SubnetStep[] {
  const hostBits = 32 - info.cidr
  const steps: SubnetStep[] = [
    {
      title: 'آدرس IP را به مبنای ۲ ببر',
      text: 'هر یک از چهار بخش آدرس را جداگانه به یک عدد ۸ بیتی تبدیل می‌کنیم.',
      rows: [
        { label: 'IP', value: info.address },
        { label: 'IP (binary)', value: ipToBinary(info.address) },
      ],
    },
    {
      title: `ماسک را از /${info.cidr} بساز`,
      text: `عدد بعد از / می‌گوید چند بیت اول «یک» است: ${info.cidr} بیت یک و بعد ${hostBits} بیت صفر. بیت‌های یک بخش شبکه و بیت‌های صفر بخش میزبان را نشان می‌دهند.`,
      rows: [
        { label: 'Mask', value: info.mask },
        { label: 'Mask (binary)', value: info.maskBinary },
      ],
    },
    {
      title: 'آدرس شبکه = IP AND Mask',
      text: 'هر بیت IP را با بیت متناظر ماسک AND می‌کنیم: فقط جایی که هر دو ۱ باشند، نتیجه ۱ است. در عمل یعنی بیت‌های بخش میزبان همه صفر می‌شوند.',
      rows: [
        { label: 'IP', value: ipToBinary(info.address) },
        { label: 'Mask', value: info.maskBinary },
        { label: 'AND', value: ipToBinary(info.network) },
        { label: 'Network', value: info.network },
      ],
    },
  ]
  if (info.broadcast) {
    steps.push({
      title: 'آدرس پخش = Network OR Wildcard',
      text: 'Wildcard وارونهٔ ماسک است (صفرها یک و یک‌ها صفر). اگر بیت‌های میزبان را همه ۱ کنیم، آدرس پخش (Broadcast) به دست می‌آید.',
      rows: [
        { label: 'Network', value: ipToBinary(info.network) },
        { label: 'Wildcard', value: ipToBinary(info.wildcard) },
        { label: 'OR', value: ipToBinary(info.broadcast) },
        { label: 'Broadcast', value: info.broadcast },
      ],
    })
  }
  const hostText =
    info.cidr === 32
      ? `${hostBits} بیت میزبان یعنی 2^0 = 1 آدرس. در /32 همین یک آدرس خود دستگاه است؛ آدرس شبکه و پخش جداگانه نداریم.`
      : info.cidr === 31
        ? `${hostBits} بیت میزبان یعنی 2^1 = 2 آدرس. در /31 (RFC 3021) هر دو آدرس برای دستگاه‌ها استفاده می‌شوند و آدرس پخش جدا نداریم.`
        : `${hostBits} بیت میزبان یعنی 2^${hostBits} = ${info.totalAddresses.toLocaleString('en-US')} آدرس. دو تای آن‌ها (آدرس شبکه و آدرس پخش) به دستگاهی داده نمی‌شوند، پس ${info.usableHosts.toLocaleString('en-US')} میزبان قابل‌استفاده می‌ماند.`
  steps.push({
    title: 'تعداد میزبان‌ها',
    text: hostText,
    rows: [
      { label: 'First host', value: info.firstHost },
      { label: 'Last host', value: info.lastHost },
    ],
  })
  return steps
}
