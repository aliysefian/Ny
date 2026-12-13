import { beforeEach, describe, expect, it, vi } from 'vitest'

function mockMatchMedia(dark: boolean) {
  const listeners = new Set<() => void>()
  const mq = {
    matches: dark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => mq) })
  return { fire: () => listeners.forEach((l) => l()), mq }
}

describe('theme store', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    document.head.innerHTML = '<meta name="theme-color" content="">'
  })

  it('defaults to light for new visitors even when the OS is dark', async () => {
    mockMatchMedia(true)
    const t = await import('@/features/theme/theme')
    expect(t.getThemePreference()).toBe('light')
    expect(t.applyTheme()).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#f8fafc')
  })

  it('follows the OS only when "system" is chosen explicitly', async () => {
    mockMatchMedia(true)
    localStorage.setItem('ny-portal:theme', 'system')
    const t = await import('@/features/theme/theme')
    expect(t.getThemePreference()).toBe('system')
    expect(t.applyTheme()).toBe('dark')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#0f172a')
  })

  it('persists an explicit choice and applies it to <html>', async () => {
    mockMatchMedia(false)
    const t = await import('@/features/theme/theme')
    t.setThemePreference('dark')
    expect(localStorage.getItem(t.THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    t.setThemePreference('light')
    expect(localStorage.getItem(t.THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    t.setThemePreference('system')
    expect(localStorage.getItem(t.THEME_STORAGE_KEY)).toBe('system')
  })

  it('reads a stored preference at startup and ignores garbage', async () => {
    mockMatchMedia(true)
    localStorage.setItem('ny-portal:theme', 'light')
    let t = await import('@/features/theme/theme')
    expect(t.getThemePreference()).toBe('light')
    expect(t.applyTheme()).toBe('light')

    vi.resetModules()
    localStorage.setItem('ny-portal:theme', 'purple')
    t = await import('@/features/theme/theme')
    expect(t.getThemePreference()).toBe('light')
  })

  it('cycles light → dark → system → light', async () => {
    mockMatchMedia(false)
    const t = await import('@/features/theme/theme')
    expect(t.nextThemePreference('light')).toBe('dark')
    expect(t.nextThemePreference('dark')).toBe('system')
    expect(t.nextThemePreference('system')).toBe('light')
  })

  it('follows OS changes only while on "system" and notifies subscribers', async () => {
    const { fire, mq } = mockMatchMedia(false)
    localStorage.setItem('ny-portal:theme', 'system')
    const t = await import('@/features/theme/theme')
    const listener = vi.fn()
    const unsubscribe = t.subscribeTheme(listener)
    t.applyTheme()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    mq.matches = true
    fire()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(listener).toHaveBeenCalled()

    t.setThemePreference('light')
    mq.matches = false
    fire()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    unsubscribe()
  })

  it('survives a blocked LocalStorage', async () => {
    mockMatchMedia(false)
    const t = await import('@/features/theme/theme')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => t.setThemePreference('dark')).not.toThrow()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    spy.mockRestore()
  })
})
