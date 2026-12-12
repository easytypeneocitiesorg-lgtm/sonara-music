/** User preferences, persisted in localStorage with safe defaults. */
import { readJSON, writeJSON, asObject } from './storage'

export const SETTINGS_KEY = 'sonora.settings.v1'

export const DEFAULT_SETTINGS = {
  theme: 'midnight',
  audioQuality: 'high',
  autoplayNext: true,
  reduceMotion: false,
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeat: 'off',
  providerArchive: true,
  providerJamendo: true,
  jamendoClientId: '',
  showImportHint: true,
}

const THEMES = ['midnight', 'carbon', 'oled']
const QUALITIES = ['low', 'standard', 'high']
const REPEATS = ['off', 'all', 'one']

export function normalizeSettings(raw) {
  const source = asObject(raw)
  const merged = { ...DEFAULT_SETTINGS, ...source }
  return {
    ...merged,
    theme: THEMES.includes(merged.theme) ? merged.theme : DEFAULT_SETTINGS.theme,
    audioQuality: QUALITIES.includes(merged.audioQuality) ? merged.audioQuality : DEFAULT_SETTINGS.audioQuality,
    repeat: REPEATS.includes(merged.repeat) ? merged.repeat : DEFAULT_SETTINGS.repeat,
    volume: typeof merged.volume === 'number' && merged.volume >= 0 && merged.volume <= 1 ? merged.volume : DEFAULT_SETTINGS.volume,
    muted: Boolean(merged.muted),
    shuffle: Boolean(merged.shuffle),
    autoplayNext: merged.autoplayNext !== false,
    reduceMotion: Boolean(merged.reduceMotion),
    providerArchive: merged.providerArchive !== false,
    providerJamendo: merged.providerJamendo !== false,
    jamendoClientId: typeof merged.jamendoClientId === 'string' ? merged.jamendoClientId.trim() : '',
    showImportHint: merged.showImportHint !== false,
  }
}

export function loadSettings() {
  return normalizeSettings(readJSON(SETTINGS_KEY, DEFAULT_SETTINGS))
}

export function saveSettings(settings) {
  return writeJSON(SETTINGS_KEY, normalizeSettings(settings))
}

/** Providers read the Jamendo identifier directly so the service layer stays framework-free. */
export function getJamendoClientId() {
  return loadSettings().jamendoClientId
}
