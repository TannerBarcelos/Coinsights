import { useEffect, useState } from 'react'
import { getBrowserStorage } from './storage'

export type ThemeMode = 'light' | 'dark'

const THEME_STORAGE_KEY = 'coininsights:theme:v1'

function readSavedTheme(): ThemeMode | null {
  const storage = getBrowserStorage()
  if (!storage) return null
  try {
    const val = storage.getItem(THEME_STORAGE_KEY)
    return val === 'light' || val === 'dark' ? val : null
  } catch {
    return null
  }
}

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyThemeToDocument(theme: ThemeMode, explicit: boolean) {
  if (typeof document === 'undefined') return
  if (explicit) {
    document.documentElement.dataset.theme = theme
  } else {
    delete document.documentElement.dataset.theme
  }
}

export function useTheme() {
  const [explicitTheme, setExplicitTheme] = useState<ThemeMode | null>(() => readSavedTheme())
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(() => getSystemTheme())

  const theme: ThemeMode = explicitTheme ?? systemTheme

  useEffect(() => {
    applyThemeToDocument(theme, explicitTheme !== null)
  }, [theme, explicitTheme])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  function toggleTheme() {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
    setExplicitTheme(next)
    const storage = getBrowserStorage()
    if (storage) {
      try {
        storage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // Ignore storage errors
      }
    }
  }

  return { theme, toggleTheme }
}
