import { describe, expect, it } from 'vitest'
import { buildDocs, groupHits, search } from '@/features/search/index-builder'
import { content } from '@/content'

const titles = (q: string) => search(q).map((d) => d.title)

describe('search', () => {
  it('indexes every searchable content type', () => {
    const kinds = new Set(buildDocs(content).map((d) => d.kind))
    for (const k of ['course', 'lesson', 'video', 'question', 'exercise', 'resource', 'project', 'tool']) expect(kinds.has(k as never)).toBe(true)
  })
  it('finds Persian titles', () => {
    expect(titles('دودویی').some((t) => t.includes('دودویی'))).toBe(true)
  })
  it('ignores Arabic/Persian letter variants and digit systems', () => {
    expect(titles('مبناهاي عددي')).toEqual(titles('مبناهای عددی'))
    expect(titles('IPv٤').length).toBeGreaterThan(0)
  })
  it('matches English technical terms', () => {
    expect(search('subnet').some((d) => d.kind === 'tool')).toBe(true)
    expect(titles('html').length).toBeGreaterThan(0)
  })
  it('matches partial words and tolerates a typo', () => {
    expect(titles('پایتو').some((t) => t.includes('پایتون'))).toBe(true)
    expect(titles('subnnet').length).toBeGreaterThan(0)
  })
  it('requires every word of a multi-word query', () => {
    expect(titles('پایتون ipv4 ویندوز')).toEqual([])
  })
  it('returns nothing for empty queries and groups results by kind', () => {
    expect(search('   ')).toEqual([])
    const groups = groupHits(search('آدرس'))
    expect(groups.length).toBeGreaterThan(0)
    expect(groups.every((g) => g.items.every((i) => i.kind === g.kind))).toBe(true)
  })
})
