import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import { palette, type Palette } from './colors'
import { KEYS, storage } from '@/lib/storage'

export type ThemePref = 'light' | 'dark' | 'system'

type ThemeContextValue = {
  colors: Palette
  scheme: 'light' | 'dark'
  pref: ThemePref
  setPref: (pref: ThemePref) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [pref, setPrefState] = useState<ThemePref>('system')

  useEffect(() => {
    storage.get(KEYS.themePref).then((v) => {
      if (v === 'light' || v === 'dark' || v === 'system') setPrefState(v)
    })
  }, [])

  const value = useMemo<ThemeContextValue>(() => {
    const scheme = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref
    return {
      colors: palette[scheme],
      scheme,
      pref,
      setPref: (next) => {
        setPrefState(next)
        void storage.set(KEYS.themePref, next)
      },
    }
  }, [pref, system])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useAppTheme must be used inside AppThemeProvider')
  return ctx
}
