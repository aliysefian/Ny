import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadContent } from '../../scripts/lib/content-loader.ts'
import { aparatEmbedUrl, parseAparat } from '@/lib/aparat'

const real = loadContent({ contentDir: resolve('content'), publicDir: resolve('public'), includeDrafts: true })

describe('real content', () => {
  it('validates without errors', () => {
    expect(real.errors).toEqual([])
  })
  it('covers all three grades and the eight sample courses', () => {
    expect(real.bundle.grades.map((g) => g.grade)).toEqual([10, 11, 12])
    expect(real.bundle.courses).toHaveLength(8)
  })
  it('does not ship the test-only fixture videos or downloads (tests/fixtures/extra)', () => {
    const fixtureIds = ['fixture-video', 'fixture-video-two', 'fixture-pdf']
    const ids = [...real.bundle.videos, ...real.bundle.resources].map((x) => x.id)
    expect(ids.filter((id) => fixtureIds.includes(id))).toEqual([])
    expect(real.bundle.videos.map((v) => parseAparat(v.aparat))).not.toContain('abc123XYZ')
    expect(real.bundle.resources.map((r) => r.file)).not.toContain('downloads/fixture.pdf')
  })
})

/** Builds a throw-away content tree and returns the loader errors. */
function errorsFor(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'ny-content-'))
  const base: Record<string, string> = {
    'site.yaml': 'title: t\ntagline: t\ndescription: d\nteacherName: n\n',
    'teacher.yaml': 'name: n\n',
    'courses/grade-10/c1/course.md': '---\nid: c1\ntitle: درس\ngrade: 10\nsummary: s\nmodules:\n  - number: 1\n---\n',
    ...files,
  }
  for (const [path, text] of Object.entries(base)) {
    const full = join(root, 'content', path)
    mkdirSync(join(full, '..'), { recursive: true })
    writeFileSync(full, text)
  }
  mkdirSync(join(root, 'public'), { recursive: true })
  return loadContent({ contentDir: join(root, 'content'), publicDir: join(root, 'public'), includeDrafts: true }).errors.map((e) => e.message)
}

const lesson = (extra: string) => `---\nid: l1\ntitle: t\ngrade: 10\ncourse: c1\nmodule: 1\n${extra}---\nبدنه\n`

describe('content validation', () => {
  it('accepts a minimal valid tree', () => {
    expect(errorsFor({ 'courses/grade-10/c1/lessons/l1.md': lesson('') })).toEqual([])
  })
  it('detects duplicate ids', () => {
    const errors = errorsFor({ 'courses/grade-10/c1/lessons/l1.md': lesson(''), 'courses/grade-10/c1/lessons/other.md': lesson('') })
    expect(errors.join(' ')).toContain('تکراری')
  })
  it('detects invalid grade values', () => {
    const errors = errorsFor({ 'courses/grade-10/c1/lessons/l1.md': lesson('').replace('grade: 10', 'grade: 9') })
    expect(errors.join(' ')).toContain('پایه')
  })
  it('detects broken internal references and unknown modules', () => {
    const errors = errorsFor({ 'courses/grade-10/c1/lessons/l1.md': lesson('videos: [nope]\n').replace('module: 1', 'module: 7') })
    expect(errors.join(' ')).toContain('«nope» پیدا نشد')
    expect(errors.join(' ')).toContain('پودمان 7')
  })
  it('detects missing required fields and unknown keys', () => {
    const errors = errorsFor({ 'courses/grade-10/c1/lessons/l1.md': '---\nid: l1\ngrade: 10\ncourse: c1\nmodule: 1\ntypo: x\n---\n' })
    expect(errors.length).toBeGreaterThanOrEqual(2)
  })
  it('detects invalid video URLs', () => {
    const video = (aparat: string) => `---\nid: v1\ntitle: t\naparat: "${aparat}"\ngrade: 10\ncourse: c1\nmodule: 1\n---\n`
    expect(errorsFor({ 'videos/v1.md': video('https://evil.example/v/abc123') }).join(' ')).toContain('آپارات')
    expect(errorsFor({ 'videos/v1.md': video('abc123') })).toEqual([])
  })
  it('detects missing local assets and non-https links', () => {
    const errors = errorsFor({
      'resources/r1.yaml': 'id: r1\ntitle: t\ndescription: d\ntype: pdf\nfile: downloads/missing.pdf\n',
      'resources/r2.yaml': 'id: r2\ntitle: t\ndescription: d\ntype: link\nurl: http://insecure.example\n',
    })
    expect(errors.join(' ')).toContain('downloads/missing.pdf')
    expect(errors.join(' ')).toContain('https')
  })
  it('requires a correct answer index for multiple choice questions', () => {
    const errors = errorsFor({
      'questions/q1.yaml': 'id: q1\ntitle: t\ngrade: 10\ncourse: c1\nquestions:\n  - id: a\n    type: mcq\n    text: x\n    options: [a, b]\n    correct: 5\n',
    })
    expect(errors.join(' ')).toContain('correct')
  })
})

describe('aparat urls', () => {
  it('accepts hashes, watch urls and official embed urls only', () => {
    expect(parseAparat('abc123')).toBe('abc123')
    expect(parseAparat('https://www.aparat.com/v/abc123')).toBe('abc123')
    expect(parseAparat('https://www.aparat.com/video/video/embed/videohash/abc123/vt/frame')).toBe('abc123')
    expect(parseAparat('http://www.aparat.com/v/abc123')).toBeNull()
    expect(parseAparat('https://aparat.com.evil.com/v/abc123')).toBeNull()
    expect(parseAparat('javascript:alert(1)')).toBeNull()
    expect(aparatEmbedUrl('abc123')).toBe('https://www.aparat.com/video/video/embed/videohash/abc123/vt/frame')
  })
})
