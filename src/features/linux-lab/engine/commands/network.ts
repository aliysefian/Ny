import { DNS_SERVER, dnsLookup, hostAt, isIp, isLan, isLocal, resolveHost, type Host } from '../network'
import type { CommandDef, Ctx, Gen } from '../types'
import { own } from '../util'

const GATEWAY = '192.168.1.1'

/** Small repeatable variation, so round-trip times look alive but tests stay deterministic. */
const jitter = (seed: number) => (Math.sin(seed * 12.9898) * 43758.5453) % 1

type Route = { ok: true; host: Host | null } | { ok: false; error: string }
function route(c: Ctx, ip: string): Route {
  const eth = c.m.net.interfaces.eth0!
  if (!isLocal(ip) && !eth.up) return { ok: false, error: 'Network is unreachable' }
  return { ok: true, host: hostAt(ip, c.m.net) }
}

function* runPing(c: Ctx): Gen<number> {
  const target = c.args[0]
  if (!target) {
    c.err('ping: usage error: Destination address required\n')
    c.issue('missing-operand')
    return 1
  }
  const n = c.o.get('c')
  if (n !== undefined && (!/^\d+$/.test(n) || Number(n) < 1)) return c.fail(`invalid argument: '${n}'`, 'bad-argument', n)
  const ip = resolveHost(target, c.m.net, c.m.fs)
  if (!ip) return c.fail(c.m.net.interfaces.eth0!.up ? `${target}: Name or service not known` : `${target}: Temporary failure in name resolution`, 'network', target, 2)
  const r = route(c, ip)
  if (!r.ok) {
    c.err(`ping: connect: ${r.error}\n`)
    c.issue('network', 'unreachable')
    return 2
  }
  const count = n === undefined ? 60 : Math.min(Number(n), 60)
  const label = isIp(target) ? ip : `${target} (${ip})`
  c.out(`PING ${target} (${ip}) 56(84) bytes of data.\n`)
  const alive = r.host && !r.host.down
  const times: number[] = []
  let sent = 0
  try {
    for (let i = 1; i <= count; i++) {
      sent++
      if (alive) {
        const t = Math.max(0.02, r.host!.rtt * (1 + jitter(i) * 0.15))
        times.push(t)
        c.out(`64 bytes from ${label}: icmp_seq=${i} ttl=${isLocal(ip) || isLan(ip) ? 64 : 64 - r.host!.hops.length} time=${t < 1 ? t.toFixed(3) : t.toFixed(1)} ms\n`)
      } else if (isLan(ip)) c.out(`From 192.168.1.10 icmp_seq=${i} Destination Host Unreachable\n`)
      if (i < count) yield { type: 'sleep', ms: 1000 }
    }
  } finally {
    const lost = Math.round((1 - times.length / sent) * 100)
    c.out(`\n--- ${target} ping statistics ---\n${sent} packets transmitted, ${times.length} received, ${lost}% packet loss, time ${(sent - 1) * 1001}ms\n`)
    if (times.length) {
      const avg = times.reduce((s, x) => s + x, 0) / times.length
      const dev = times.reduce((s, x) => s + Math.abs(x - avg), 0) / times.length
      c.out(`rtt min/avg/max/mdev = ${[Math.min(...times), avg, Math.max(...times), dev].map((x) => x.toFixed(3)).join('/')} ms\n`)
    }
  }
  if (!alive) c.issue('network', 'no-reply')
  return alive ? 0 : 1
}

function runIp(c: Ctx): number {
  const args = c.args.filter((a) => a !== '-4' && a !== '-c' && a !== '-br')
  const brief = c.args.includes('-br')
  const [object = '', action = 'show', ...rest] = args
  const { interfaces } = c.m.net
  const is = (full: string) => object !== '' && full.startsWith(object)
  const usage = () => {
    c.err('Usage: ip [ addr | link | route ] [ show ]\n       ip link set DEVICE { up | down }\n')
    c.issue(object ? 'bad-argument' : 'missing-operand', object || undefined)
    return 255
  }
  if (!object) return usage()
  if (is('link') && action === 'set') {
    const [dev, state] = rest[0] === 'dev' ? rest.slice(1) : rest
    const face = dev ? own(interfaces, dev) : undefined
    if (!dev || !/^(up|down)$/.test(state ?? '')) return usage()
    if (!face) {
      c.err(`Cannot find device "${dev}"\n`)
      c.issue('bad-argument', dev)
      return 1
    }
    if (c.cred.uid !== 0) {
      c.err('RTNETLINK answers: Operation not permitted\n')
      c.issue('permission', dev)
      return 2
    }
    face.up = state === 'up'
    return 0
  }
  if (!'show'.startsWith(action) && action !== 'list') {
    if (['add', 'del', 'set'].includes(action)) return c.fail(`'${object} ${action}' is not supported in this simulator`, 'unsupported-option', action)
    return usage()
  }
  if (is('route')) {
    const eth = interfaces.eth0!
    if (eth.up) c.out(`default via ${GATEWAY} dev eth0 proto dhcp src ${eth.ip.split('/')[0]} metric 100\n192.168.1.0/24 dev eth0 proto kernel scope link src ${eth.ip.split('/')[0]} metric 100\n`)
    return 0
  }
  const withAddress = is('address')
  if (!withAddress && !is('link')) {
    c.err(`Object "${object}" is unknown, try "ip help".\n`)
    c.issue('bad-argument', object)
    return 1
  }
  const only = rest[0] === 'dev' ? rest[1] : rest[0]
  if (only && !own(interfaces, only)) {
    c.err(`Device "${only}" does not exist.\n`)
    c.issue('bad-argument', only)
    return 1
  }
  Object.entries(interfaces).forEach(([name, f], i) => {
    if (only && only !== name) return
    const lo = name === 'lo'
    const state = lo ? 'UNKNOWN' : f.up ? 'UP' : 'DOWN'
    if (brief) return c.out(`${name.padEnd(16)} ${state.padEnd(14)} ${withAddress ? (f.up ? f.ip : '') : f.mac}\n`)
    c.out(`${i + 1}: ${name}: <${lo ? 'LOOPBACK' : 'BROADCAST,MULTICAST'}${f.up ? ',UP,LOWER_UP' : ''}> mtu ${lo ? 65536 : 1500} qdisc ${lo ? 'noqueue' : 'fq_codel'} state ${state} group default qlen 1000\n`)
    c.out(`    link/${lo ? 'loopback' : 'ether'} ${f.mac} brd ${lo ? '00:00:00:00:00:00' : 'ff:ff:ff:ff:ff:ff'}\n`)
    if (withAddress && f.up) c.out(`    inet ${f.ip} ${lo ? 'scope host lo' : 'brd 192.168.1.255 scope global dynamic eth0'}\n       valid_lft forever preferred_lft forever\n`)
  })
  return 0
}

export const networkCommands: CommandDef[] = [
  {
    name: 'ip',
    summary: 'Show / manipulate routing, network devices and interfaces',
    usage: ['ip [ addr | link | route ] [ show ]', 'ip link set DEVICE { up | down }'],
    raw: true,
    category: 'network',
    level: 'intermediate',
    module: 'm13',
    dir: '/bin',
    fa: { title: 'نشانی و کارت شبکه', desc: 'نشانی IP، کارت‌های شبکه و مسیرها را نشان می‌دهد. ip addr نشانی‌ها و ip route مسیر خروج به شبکه‌های دیگر را نشان می‌دهد. شبکهٔ این آزمایشگاه ساختگی است.' },
    examples: [
      { cmd: 'ip addr', fa: 'نشانی‌های IP این رایانه' },
      { cmd: 'ip route', fa: 'دروازهٔ پیش‌فرض (gateway)' },
      { cmd: 'sudo ip link set eth0 up', fa: 'روشن کردن کارت شبکه' },
    ],
    mistakes: [{ wrong: 'ipconfig', fa: 'ipconfig دستور ویندوز است؛ در لینوکس ip addr بنویس.' }, { wrong: 'ip', fa: 'بگو چه چیزی را می‌خواهی: ip addr یا ip route' }],
    related: ['ping', 'ss', 'hostname'],
    run: runIp,
  },
  {
    name: 'ping',
    summary: 'Send ICMP ECHO_REQUEST to network hosts',
    usage: ['ping [-c COUNT] DESTINATION'],
    description: 'Simulated: no packet ever leaves this page. Known names: gateway.lab, server.lab, printer.lab, school.example, library.example.',
    options: [{ flags: '-c COUNT', en: 'stop after COUNT replies', fa: 'بعد از این تعداد پاسخ تمام می‌شود.' }],
    category: 'network',
    level: 'beginner',
    module: 'm13',
    dir: '/bin',
    fa: { title: 'آیا آن رایانه پاسخ می‌دهد؟', desc: 'به یک رایانه پیام کوتاه می‌فرستد تا ببینی در دسترس است و پاسخ چقدر طول می‌کشد. در لینوکس تا وقتی Ctrl+C نزنی ادامه دارد. این‌جا هیچ بسته‌ای به شبکهٔ واقعی فرستاده نمی‌شود.' },
    examples: [{ cmd: 'ping -c 4 server.lab', fa: 'چهار پیام به سرور آزمایشگاه' }, { cmd: 'ping -c 2 192.168.1.1', fa: 'بررسی دروازهٔ شبکه' }],
    mistakes: [{ wrong: 'ping server.lab', fa: 'بدون -c تمام نمی‌شود؛ با Ctrl+C متوقفش کن.' }, { wrong: 'ping google.com', fa: 'این آزمایشگاه به اینترنت وصل نیست؛ نام‌های ساختگی مثل school.example را امتحان کن.' }],
    related: ['traceroute', 'ip', 'nslookup'],
    run: runPing,
  },
  {
    name: 'ss',
    summary: 'Another utility to investigate sockets',
    usage: ['ss [-t] [-l] [-n] [-p]'],
    options: [
      { flags: '-t, --tcp', en: 'display TCP sockets', fa: 'فقط اتصال‌های TCP.' },
      { flags: '-l, --listening', en: 'display only listening sockets', fa: 'فقط درگاه‌هایی که منتظر اتصال‌اند.' },
      { flags: '-n, --numeric', en: 'do not try to resolve service names', fa: 'شمارهٔ درگاه به‌جای نام سرویس.' },
      { flags: '-p, --processes', en: 'show process using socket', fa: 'نام برنامهٔ صاحب درگاه.' },
      { flags: '-u, --udp', en: 'display UDP sockets', fa: 'اتصال‌های UDP.' },
      { flags: '-a, --all', en: 'display both listening and established sockets', fa: 'همهٔ درگاه‌ها.' },
    ],
    category: 'network',
    level: 'advanced',
    module: 'm13',
    fa: { title: 'درگاه‌ها و اتصال‌ها', desc: 'نشان می‌دهد چه درگاه‌هایی (port) روی این رایانه باز و منتظر اتصال‌اند. هر سرویس شبکه یک درگاه دارد؛ مثلاً SSH درگاه ۲۲.' },
    examples: [{ cmd: 'ss -tln', fa: 'درگاه‌های TCP باز به شکل عددی' }],
    mistakes: [{ wrong: 'ss', fa: 'بدون -l فقط اتصال‌های برقرار را نشان می‌دهد که این‌جا خالی است.' }],
    related: ['ip', 'ps'],
    run: (c) => {
      const show = (c.o.has('l') || c.o.has('a')) && (!c.o.has('u') || c.o.has('t'))
      const names: Record<number, string> = { 22: 'ssh', 80: 'http', 443: 'https', 631: 'ipp', 3306: 'mysql', 8080: 'http-alt' }
      c.out(`State    Recv-Q   Send-Q     Local Address:Port     Peer Address:Port${c.o.has('p') ? '  Process' : ''}\n`)
      if (!show) return
      for (const l of c.m.net.listening) {
        const port = c.o.has('n') ? String(l.port) : (names[l.port] ?? String(l.port))
        c.out(`LISTEN   0        128        ${`${l.address}:${port}`.padEnd(22)} 0.0.0.0:*${c.o.has('p') && c.cred.uid === 0 ? `          users:(("${l.process}"))` : ''}\n`)
      }
    },
  },
  {
    name: 'traceroute',
    summary: 'Print the route packets trace to network host',
    usage: ['traceroute HOST'],
    description: 'Simulated: the path only exists inside this lab.',
    category: 'network',
    level: 'intermediate',
    module: 'm13',
    fa: { title: 'مسیر رسیدن به مقصد', desc: 'مسیریاب‌هایی را که پیام از آن‌ها رد می‌شود یکی‌یکی نشان می‌دهد؛ هر خط یک «گام» است.' },
    examples: [{ cmd: 'traceroute school.example', fa: 'گام‌های رسیدن به سایت مدرسه' }],
    mistakes: [{ wrong: 'tracert', fa: 'tracert دستور ویندوز است؛ در لینوکس traceroute.' }],
    related: ['ping', 'ip'],
    run: (c) => {
      const target = c.args[0]
      if (!target) {
        c.err('Usage: traceroute HOST\n')
        c.issue('missing-operand')
        return 2
      }
      const ip = resolveHost(target, c.m.net, c.m.fs)
      if (!ip) {
        c.err(`${target}: Name or service not known\nCannot handle "host" cmdline arg \`${target}' on position 1 (argc 1)\n`)
        c.issue('network', target)
        return 2
      }
      const r = route(c, ip)
      if (!r.ok) {
        c.err(`connect: ${r.error}\n`)
        c.issue('network', 'unreachable')
        return 1
      }
      c.out(`traceroute to ${target} (${ip}), 30 hops max, 60 byte packets\n`)
      const hops = [...(r.host?.hops ?? [GATEWAY]), ip]
      hops.forEach((hop, i) => {
        const last = i === hops.length - 1
        if (last && (!r.host || r.host.down)) return c.out(`${String(i + 1).padStart(2)}  * * *\n`)
        const base = ((r.host?.rtt ?? 1) * (i + 1)) / hops.length
        const name = c.m.net.hosts.find((h) => h.ip === hop)?.name ?? hop
        c.out(`${String(i + 1).padStart(2)}  ${last && !isIp(target) ? target : name} (${hop})  ${[1, 2, 3].map((k) => `${(base * (1 + jitter(i * 3 + k) * 0.1)).toFixed(3)} ms`).join('  ')}\n`)
      })
      if (!r.host || r.host.down) c.issue('network', 'no-reply')
    },
  },
  {
    name: 'nslookup',
    summary: 'Query Internet name servers interactively',
    usage: ['nslookup NAME'],
    description: 'Asks the virtual name server of this lab. /etc/hosts is not consulted.',
    category: 'network',
    level: 'intermediate',
    module: 'm13',
    fa: { title: 'پیدا کردن IP یک نام', desc: 'از کارساز نام (DNS) می‌پرسد نشانی IP یک نام چیست. برخلاف ping به فایل /etc/hosts نگاه نمی‌کند.' },
    examples: [{ cmd: 'nslookup school.example', fa: 'نشانی IP سایت مدرسه' }],
    mistakes: [{ wrong: 'nslookup', fa: 'در این شبیه‌ساز باید نام را هم بنویسی.' }],
    related: ['ping', 'ip'],
    run: (c) => {
      const name = c.args[0]
      if (!name) {
        c.err('nslookup: interactive mode is not supported in this simulator; give a name\n')
        c.issue('missing-operand')
        return 1
      }
      if (!c.m.net.interfaces.eth0!.up) {
        c.out(`;; communications error to ${DNS_SERVER}#53: timed out\n`)
        c.issue('network', 'unreachable')
        return 1
      }
      c.out(`Server:\t\t${DNS_SERVER}\nAddress:\t${DNS_SERVER}#53\n\n`)
      const host = isIp(name) ? hostAt(name, c.m.net) : null
      if (host) return c.out(`${name.split('.').reverse().join('.')}.in-addr.arpa\tname = ${host.name}.\n`)
      const ip = dnsLookup(name, c.m.net)
      if (!ip) {
        c.out(`** server can't find ${name}: NXDOMAIN\n`)
        c.issue('network', name)
        return 1
      }
      c.out(`Non-authoritative answer:\nName:\t${name}\nAddress: ${ip}\n`)
    },
  },
]
