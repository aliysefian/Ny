import { useSyncExternalStore } from 'react'
import { DEFAULT_THEME, getThemePreference, nextThemePreference, resolveTheme, setThemePreference, subscribeTheme, type ThemePreference } from './theme'

const getServerSnapshot = (): ThemePreference => DEFAULT_THEME

export function useTheme() {
  const preference = useSyncExternalStore(subscribeTheme, getThemePreference, getServerSnapshot)
  return {
    preference,
    resolved: resolveTheme(preference),
    setPreference: setThemePreference,
    cycle: () => setThemePreference(nextThemePreference(preference)),
  }
}
