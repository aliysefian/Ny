import type { VirtualFs } from './fs'

/** A tiny fictional network. Addresses outside the lab use the documentation ranges, so no real host is ever named. */
export interface Host {
  name: string
  ip: string
  /** Base round-trip time in milliseconds. */
  rtt: number
  hops: string[]
  /** Does not answer ping. */
  down?: boolean
}
export interface Interface {
  up: boolean
  ip: string
  mac: string
}
export interface NetworkState {
  interfaces: Record<string, Interface>
  hosts: Host[]
  /** Listening TCP ports of this machine. */
  listening: { port: number; address: string; process: string }[]
}

const GATEWAY = '192.168.1.1'
const ISP = ['198.51.100.1', '198.51.100.14']

export const defaultNetwork = (): NetworkState => ({
  interfaces: {
    lo: { up: true, ip: '127.0.0.1/8', mac: '00:00:00:00:00:00' },
    eth0: { up: true, ip: '192.168.1.10/24', mac: '52:54:00:1a:2b:3c' },
  },
  hosts: [
    { name: 'gateway.lab', ip: GATEWAY, rtt: 0.6, hops: [] },
    { name: 'server.lab', ip: '192.168.1.20', rtt: 0.8, hops: [] },
    { name: 'printer.lab', ip: '192.168.1.30', rtt: 1.4, hops: [], down: true },
    { name: 'school.example', ip: '203.0.113.10', rtt: 24, hops: [GATEWAY, ...ISP] },
    { name: 'library.example', ip: '203.0.113.25', rtt: 41, hops: [GATEWAY, ...ISP, '203.0.113.1'] },
  ],
  listening: [
    { port: 22, address: '0.0.0.0', process: 'sshd' },
    { port: 631, address: '127.0.0.1', process: 'cupsd' },
  ],
})

export const isIp = (s: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((n) => Number(n) <= 255)
export const DNS_SERVER = '127.0.0.53'

/** Name lookup in the order Linux uses: /etc/hosts first, then (virtual) DNS. */
export function resolveHost(name: string, net: NetworkState, fs: VirtualFs): string | null {
  if (isIp(name)) return name
  for (const line of (fs.peek('/etc/hosts')?.content ?? '').split('\n')) {
    const [ip, ...names] = line.replace(/#.*/, '').trim().split(/\s+/)
    if (ip && isIp(ip) && names.includes(name)) return ip
  }
  return dnsLookup(name, net)
}
export function dnsLookup(name: string, net: NetworkState): string | null {
  return net.interfaces.eth0?.up ? (net.hosts.find((h) => h.name === name.toLowerCase())?.ip ?? null) : null
}

/** The host behind an address; this machine answers for its own addresses. */
export function hostAt(ip: string, net: NetworkState): Host | null {
  if (ip.startsWith('127.') || ip === net.interfaces.eth0?.ip.split('/')[0]) return { name: 'localhost', ip, rtt: 0.04, hops: [] }
  return net.hosts.find((h) => h.ip === ip) ?? null
}
export const isLocal = (ip: string) => ip.startsWith('127.')
export const isLan = (ip: string) => ip.startsWith('192.168.1.')
