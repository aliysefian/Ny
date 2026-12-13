import { describe, expect, it } from 'vitest'
import { convertNumber, explainConversion, explainConversionSteps } from '@/features/educational-tools/lib/number-systems'
import { calculateSubnet, explainSubnet, ipToBinary, maskToCidr } from '@/features/educational-tools/lib/subnet'
import { evaluateGate, truthTable, type Gate } from '@/features/educational-tools/lib/logic-gates'
import { convertStorage, formatQuantity, parseQuantity } from '@/features/educational-tools/lib/storage-units'

describe('number systems', () => {
  it('converts binary to every base', () => {
    const r = convertNumber('1011', 2)
    expect(r.ok && r.outputs).toEqual({ 2: '1011', 8: '13', 10: '11', 16: 'B' })
  })
  it('converts hex (case-insensitive, with prefix) and Persian digits', () => {
    const r = convertNumber('0xff', 16)
    expect(r.ok && r.outputs[10]).toBe('255')
    const p = convertNumber('۲۵', 10)
    expect(p.ok && p.outputs[2]).toBe('11001')
  })
  it('handles zero and very large numbers exactly', () => {
    const z = convertNumber('0', 10)
    expect(z.ok && z.outputs[2]).toBe('0')
    const big = convertNumber('18446744073709551615', 10)
    expect(big.ok && big.outputs[16]).toBe('FFFFFFFFFFFFFFFF')
  })
  it('rejects invalid digits with a helpful message', () => {
    const r = convertNumber('1021', 2)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('مبنای 2')
    expect(convertNumber('', 10).ok).toBe(false)
    expect(convertNumber('-5', 10).ok).toBe(false)
  })
  it('explains division steps', () => {
    const r = convertNumber('13', 10)
    if (!r.ok) throw new Error()
    const lines = explainConversion(r.value, 10, 2, '13')
    expect(lines.join('\n')).toContain('13 ÷ 2 = 6')
  })
})

describe('IPv4 subnet calculator', () => {
  it('computes a /24', () => {
    const r = calculateSubnet('192.168.1.10/24')
    if (!r.ok) throw new Error(r.error)
    expect(r.info).toMatchObject({
      network: '192.168.1.0',
      broadcast: '192.168.1.255',
      mask: '255.255.255.0',
      firstHost: '192.168.1.1',
      lastHost: '192.168.1.254',
      totalAddresses: 256,
      usableHosts: 254,
      cidr: 24,
    })
  })
  it('computes a /28 in the middle of a block', () => {
    const r = calculateSubnet('10.0.5.77/28')
    if (!r.ok) throw new Error(r.error)
    expect(r.info.network).toBe('10.0.5.64')
    expect(r.info.broadcast).toBe('10.0.5.79')
    expect(r.info.usableHosts).toBe(14)
  })
  it('treats /31 as two usable addresses without broadcast', () => {
    const r = calculateSubnet('10.0.0.1/31')
    if (!r.ok) throw new Error(r.error)
    expect(r.info).toMatchObject({ network: '10.0.0.0', firstHost: '10.0.0.0', lastHost: '10.0.0.1', usableHosts: 2, broadcast: null })
    expect(r.info.note).toContain('RFC 3021')
  })
  it('treats /32 as a single host', () => {
    const r = calculateSubnet('10.0.0.9/32')
    if (!r.ok) throw new Error(r.error)
    expect(r.info).toMatchObject({ network: '10.0.0.9', firstHost: '10.0.0.9', lastHost: '10.0.0.9', usableHosts: 1, totalAddresses: 1, broadcast: null })
  })
  it('handles /0, /30 and high addresses without sign overflow', () => {
    const z = calculateSubnet('1.2.3.4/0')
    expect(z.ok && z.info.mask).toBe('0.0.0.0')
    const hi = calculateSubnet('255.255.255.254/30')
    expect(hi.ok && hi.info.broadcast).toBe('255.255.255.255')
    expect(hi.ok && hi.info.usableHosts).toBe(2)
  })
  it('accepts dotted masks and Persian digits', () => {
    const r = calculateSubnet('۱۹۲.۱۶۸.۱.۱۰ 255.255.255.0')
    expect(r.ok && r.info.cidr).toBe(24)
  })
  it('rejects invalid input', () => {
    expect(calculateSubnet('192.168.1.300/24').ok).toBe(false)
    expect(calculateSubnet('192.168.1.1/33').ok).toBe(false)
    expect(calculateSubnet('192.168.1.1 255.0.255.0').ok).toBe(false)
    expect(calculateSubnet('192.168.1.1').ok).toBe(false)
    expect(maskToCidr('255.255.240.0')).toBe(20)
  })
})

describe('logic gates', () => {
  const expected: Record<Gate, number[]> = {
    AND: [0, 0, 0, 1],
    OR: [0, 1, 1, 1],
    XOR: [0, 1, 1, 0],
    NAND: [1, 1, 1, 0],
    NOR: [1, 0, 0, 0],
    NOT: [1, 0],
  }
  for (const [gate, outs] of Object.entries(expected) as [Gate, number[]][]) {
    it(`${gate} truth table`, () => {
      expect(truthTable(gate).map((r) => r.out)).toEqual(outs)
    })
  }
  it('evaluates directly', () => {
    expect(evaluateGate('XOR', true, true)).toBe(false)
    expect(evaluateGate('NOT', false)).toBe(true)
  })
})

describe('storage units', () => {
  it('distinguishes decimal and binary prefixes', () => {
    expect(convertStorage(1, 'KB', 'B')).toBe(1000)
    expect(convertStorage(1, 'KiB', 'B')).toBe(1024)
    expect(convertStorage(1, 'GiB', 'MiB')).toBe(1024)
    expect(convertStorage(1, 'GB', 'MB')).toBe(1000)
  })
  it('converts bits and bytes', () => {
    expect(convertStorage(1, 'B', 'bit')).toBe(8)
    expect(convertStorage(16, 'bit', 'B')).toBe(2)
  })
  it('shows why a "500 GB" disk is about 465 GiB', () => {
    expect(convertStorage(500, 'GB', 'GiB')).toBeCloseTo(465.66, 2)
  })
  it('parses and formats quantities', () => {
    expect(parseQuantity('۱٫۵')).toEqual({ ok: true, value: 1.5 })
    expect(parseQuantity('abc').ok).toBe(false)
    expect(parseQuantity('').ok).toBe(false)
    expect(formatQuantity(1024)).toBe('1024')
    expect(formatQuantity(0.125)).toBe('0.125')
  })
})

describe('subnet step-by-step explanation', () => {
  const info = (text: string) => {
    const r = calculateSubnet(text)
    if (!r.ok) throw new Error(r.error)
    return r.info
  }
  it('converts dotted addresses to 8-bit groups', () => {
    expect(ipToBinary('192.168.1.10')).toBe('11000000.10101000.00000001.00001010')
    expect(ipToBinary('0.0.0.0')).toBe('00000000.00000000.00000000.00000000')
  })
  it('explains a /24 with AND, OR and host count', () => {
    const steps = explainSubnet(info('192.168.1.10/24'))
    expect(steps.map((s) => s.title)).toEqual(['آدرس IP را به مبنای ۲ ببر', 'ماسک را از /24 بساز', 'آدرس شبکه = IP AND Mask', 'آدرس پخش = Network OR Wildcard', 'تعداد میزبان‌ها'])
    const and = steps[2]!.rows!
    expect(and.find((r) => r.label === 'AND')!.value).toBe('11000000.10101000.00000001.00000000')
    expect(and.find((r) => r.label === 'Network')!.value).toBe('192.168.1.0')
    const or = steps[3]!.rows!
    expect(or.find((r) => r.label === 'Broadcast')!.value).toBe('192.168.1.255')
    expect(steps[4]!.text).toContain('2^8 = 256')
    expect(steps[4]!.text).toContain('254 میزبان')
  })
  it('skips the broadcast step and explains the exception for /31 and /32', () => {
    const s31 = explainSubnet(info('10.0.0.1/31'))
    expect(s31.some((s) => s.title.includes('پخش'))).toBe(false)
    expect(s31.at(-1)!.text).toContain('RFC 3021')
    const s32 = explainSubnet(info('10.0.0.9/32'))
    expect(s32.at(-1)!.text).toContain('/32')
  })
})

describe('structured number conversion steps', () => {
  it('builds a division table for small numbers', () => {
    const r = convertNumber('13', 10)
    if (!r.ok) throw new Error()
    const steps = explainConversionSteps(r.value, 10, 2, '13')
    expect(steps.division?.rows.map((x) => x.remainder).join('')).toBe('1011')
    expect(steps.division?.result).toBe('1101')
    expect(steps.division?.rows[0]).toEqual({ dividend: '13', divisor: 2, quotient: '6', remainder: '1' })
  })
  it('omits the table for very large numbers and adds grouping tips', () => {
    const big = convertNumber('18446744073709551615', 10)
    if (!big.ok) throw new Error()
    expect(explainConversionSteps(big.value, 10, 2, '18446744073709551615').division).toBeUndefined()
    const bin = convertNumber('1011', 2)
    if (!bin.ok) throw new Error()
    expect(explainConversionSteps(bin.value, 2, 16, '1011').notes[0]).toContain('۴ بیت'.replace('۴', '4'))
  })
})
