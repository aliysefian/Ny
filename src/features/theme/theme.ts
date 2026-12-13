/**
 * Theme store: light / dark / system, persisted in LocalStorage and mirrored to the
 * `dark` class on <html>. Framework-free so the no-flash script in index.html and the
 * React hook share the exact same rules.
 */
export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'ny-portal:theme'
export const THEME_ORDER: ThemePreference[] = ['light', 'dark', 'system']

const META_COLORS: Record<ResolvedTheme, string> = { light: '#f8fafc', dark: '#0f172a' }
const MEDIA = '(prefers-color-scheme: dark)'

const isPreference = (v: unknown): v is ThemePreference => v === 'light' || v === 'dark' || v === 'system'

/** New visitors get light mode; "system" is an explicit choice. */
export const DEFAULT_THEME: ThemePreference = 'light'

function readStored(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isPreference(raw) ? raw : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(MEDIA).matches
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return pref
}

let preference: ThemePreference = typeof window === 'undefined' ? DEFAULT_THEME : readStored()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export function applyTheme(pref: ThemePreference = preference) {
  const resolved = resolveTheme(pref)
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[resolved])
  return resolved
}

export function getThemePreference(): ThemePreference {
  return preference
}

export function setThemePreference(pref: ThemePreference) {
  preference = pref
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref)
  } catch {
    /* private mode / storage blocked: the choice simply lasts for this page view */
  }
  applyTheme(pref)
  notify()
}

/** The next preference when the user presses the toggle: light → dark → system → light. */
export function nextThemePreference(pref: ThemePreference): ThemePreference {
  return THEME_ORDER[(THEME_ORDER.indexOf(pref) + 1) % THEME_ORDER.length]!
}

/** Subscribe to preference changes, OS scheme changes and changes made in another tab. */
export function subscribeTheme(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) {
      preference = readStored()
      applyTheme()
      notify()
    }
  }
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia(MEDIA) : null
  const onMedia = () => {
    if (preference === 'system') applyTheme()
    notify()
  }
  window.addEventListener('storage', onStorage)
  mq?.addEventListener?.('change', onMedia)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
    mq?.removeEventListener?.('change', onMedia)
  }
}
