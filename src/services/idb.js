/**
 * IndexedDB layer for imported audio.
 *
 * Audio files can be many megabytes, so blobs live in IndexedDB rather than
 * localStorage. Access is fully guarded: if IndexedDB is unavailable (private
 * mode, blocked iframe) imports still play for the session, they just do not
 * survive a reload.
 */

const DB_NAME = 'sonora'
const DB_VERSION = 1
const AUDIO_STORE = 'audio'
const META_STORE = 'meta'

let dbPromise = null
let unavailableReason = null

function hasIDB() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null
  } catch {
    return false
  }
}

export function idbUnavailableReason() {
  return unavailableReason
}

function openDB() {
  if (!hasIDB()) {
    unavailableReason = 'IndexedDB is not available in this browser context.'
    return Promise.reject(new Error(unavailableReason))
  }
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    let request
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION)
    } catch (error) {
      unavailableReason = 'IndexedDB could not be opened.'
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'key' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      unavailableReason = 'IndexedDB was blocked by the browser.'
      reject(request.error)
    }
    request.onblocked = () => {
      unavailableReason = 'IndexedDB is blocked by another tab.'
      reject(new Error(unavailableReason))
    }
  }).catch((error) => {
    dbPromise = null
    throw error
  })
  return dbPromise
}

function tx(store, mode, run) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(store, mode)
        const request = run(transaction.objectStore(store))
        transaction.oncomplete = () => resolve(request ? request.result : undefined)
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })
  )
}

export async function putAudio(record) {
  return tx(AUDIO_STORE, 'readwrite', (store) => store.put(record))
}

export async function getAudio(id) {
  return tx(AUDIO_STORE, 'readonly', (store) => store.get(id))
}

export async function deleteAudio(id) {
  return tx(AUDIO_STORE, 'readwrite', (store) => store.delete(id))
}

export async function listAudioKeys() {
  try {
    const keys = await tx(AUDIO_STORE, 'readonly', (store) => store.getAllKeys())
    return keys || []
  } catch {
    return []
  }
}

export async function clearAudio() {
  try {
    await tx(AUDIO_STORE, 'readwrite', (store) => store.clear())
    await tx(META_STORE, 'readwrite', (store) => store.clear())
  } catch {
    /* nothing persisted to clear */
  }
}

export async function estimateUsage() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate()
      return { usage, quota }
    }
  } catch {
    /* ignore */
  }
  return { usage: 0, quota: 0 }
}

export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist()
    }
  } catch {
    /* ignore */
  }
  return false
}
