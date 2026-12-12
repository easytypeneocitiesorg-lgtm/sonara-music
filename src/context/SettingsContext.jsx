import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { loadSettings, normalizeSettings, saveSettings } from '../services/settings'

const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => loadSettings())
  const timer = useRef(null)

  const update = useCallback((patch) => {
    setSettings((previous) => {
      const next = normalizeSettings({ ...previous, ...patch })
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => saveSettings(next), 250)
      return next
    })
  }, [])

  const value = useMemo(() => ({ settings, update }), [settings, update])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used inside SettingsProvider')
  return context
}
