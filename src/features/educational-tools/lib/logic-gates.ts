export type Gate = 'AND' | 'OR' | 'NOT' | 'XOR' | 'NAND' | 'NOR'

export const gates: { id: Gate; label: string; inputs: 1 | 2; description: string }[] = [
  { id: 'AND', label: 'AND (و)', inputs: 2, description: 'فقط وقتی هر دو ورودی ۱ باشند، خروجی ۱ است.' },
  { id: 'OR', label: 'OR (یا)', inputs: 2, description: 'اگر حداقل یکی از ورودی‌ها ۱ باشد، خروجی ۱ است.' },
  { id: 'NOT', label: 'NOT (نقیض)', inputs: 1, description: 'خروجی برعکس ورودی است.' },
  { id: 'XOR', label: 'XOR (یای انحصاری)', inputs: 2, description: 'اگر ورودی‌ها با هم فرق داشته باشند، خروجی ۱ است.' },
  { id: 'NAND', label: 'NAND (نقیض AND)', inputs: 2, description: 'برعکس AND: فقط وقتی هر دو ورودی ۱ باشند، خروجی ۰ است.' },
  { id: 'NOR', label: 'NOR (نقیض OR)', inputs: 2, description: 'برعکس OR: فقط وقتی هر دو ورودی ۰ باشند، خروجی ۱ است.' },
]

export function evaluateGate(gate: Gate, a: boolean, b = false): boolean {
  switch (gate) {
    case 'AND': return a && b
    case 'OR': return a || b
    case 'NOT': return !a
    case 'XOR': return a !== b
    case 'NAND': return !(a && b)
    case 'NOR': return !(a || b)
  }
}

export interface TruthRow {
  a: 0 | 1
  b?: 0 | 1
  out: 0 | 1
}

export function truthTable(gate: Gate): TruthRow[] {
  const bit = (v: boolean): 0 | 1 => (v ? 1 : 0)
  if (gate === 'NOT') return [false, true].map((a) => ({ a: bit(a), out: bit(evaluateGate(gate, a)) }))
  const rows: TruthRow[] = []
  for (const a of [false, true]) for (const b of [false, true]) rows.push({ a: bit(a), b: bit(b), out: bit(evaluateGate(gate, a, b)) })
  return rows
}
