/**
 * Storage helpers.
 *
 * SONORA persists data in the browser only. Some embedding contexts (sandboxed
 * iframes, private windows) block localStorage entirely, so every access is
 * guarded and falls back to an in-memory store for the current session. The app
 * keeps working, and Settings honestly reports when persistence is unavailable.
 */

const memory = new Map()
let cachedAvailability = null

export function storageAvailable() {
  if (cachedAvailability !== null) return cachedAvailability
  try {
    const key = '__sonora_probe__'
    window.localStorage.setItem(key, '1')
    window.localStorage.removeItem(key)
    cachedAvailability = true
  } catch {
    cachedAvailability = false
  }
  return cachedAvailability
}

export function readJSON(key, fallback) {
  try {
    const raw = storageAvailable() ? window.localStorage.getItem(key) : memory.get(key)
    if (raw == null) return fallback
    const parsed = JSON.parse(raw)
    if (parsed == null) return fallback
    return parsed
  } catch {
    // Corrupt payloads are dropped rather than crashing the app.
    try {
      if (storageAvailable()) window.localStorage.removeItem(key)
    } catch {
      /* ignore */
    }
    memory.delete(key)
    return fallback
  }
}

export function writeJSON(key, value) {
  const serialized = JSON.stringify(value)
  try {
    if (storageAvailable()) {
      window.localStorage.setItem(key, serialized)
      return true
    }
  } catch {
    // Quota exceeded or blocked: keep the session state in memory.
  }
  memory.set(key, serialized)
  return false
}

export function removeKey(key) {
  try {
    if (storageAvailable()) window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
  memory.delete(key)
}

export function clearAppStorage(prefix = 'sonora.') {
  try {
    if (!storageAvailable()) return
    const keys = []
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key && key.startsWith(prefix)) keys.push(key)
    }
    keys.forEach((key) => window.localStorage.removeItem(key))
  } catch {
    /* ignore */
  }
  memory.clear()
}

/** Guard arbitrary array payloads restored from disk. */
export function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : []
}

export function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}
