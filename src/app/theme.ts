export type ThemeMode = 'light' | 'dark' | 'system'

export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'flowshot-theme'

export const DEFAULT_THEME: ThemeMode = 'light'

export function getStoredTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored
    }
  } catch {
    return DEFAULT_THEME
  }

  return DEFAULT_THEME
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  return mode
}

export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode)
  const root = document.documentElement

  root.dataset.theme = resolved
  root.style.colorScheme = resolved

  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // Pengaturan tema tetap berlaku untuk sesi ini meski penyimpanan tidak tersedia.
  }

  return resolved
}
