/**
 * Local file import provider.
 *
 * Files never leave the device. Audio blobs are written to IndexedDB and stream
 * from an in-memory object URL, so imported tracks play with no network and no
 * API key. Text metadata is read from ID3v2 tags when present; otherwise the
 * filename is parsed. Embedded cover art is not extracted — imported tracks use
 * SONORA's generated sleeve instead.
 */
import { getAudio, putAudio, deleteAudio } from '../idb'

const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba|webm)$/i
const objectUrls = new Map()

export const MAX_IMPORT_BYTES = 120 * 1024 * 1024

export function isSupportedFile(file) {
  if (!file) return false
  if (file.type && file.type.startsWith('audio/')) return true
  return AUDIO_EXT.test(file.name || '')
}

function synchsafe(view, offset) {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  )
}

function decodeText(bytes, encoding) {
  try {
    if (encoding === 3) return new TextDecoder('utf-8').decode(bytes)
    if (encoding === 1 || encoding === 2) {
      const decoder = new TextDecoder(encoding === 1 ? 'utf-16le' : 'utf-16be')
      let text = decoder.decode(bytes)
      return text.replace(/^\uFEFF/, '')
    }
    return new TextDecoder('iso-8859-1').decode(bytes)
  } catch {
    return ''
  }
}

/** Minimal ID3v2.3 / 2.4 reader for the common text frames. */
export function parseID3(buffer) {
  const tags = {}
  try {
    const view = new DataView(buffer)
    if (view.byteLength < 12) return tags
    if (view.getUint8(0) !== 0x49 || view.getUint8(1) !== 0x44 || view.getUint8(2) !== 0x33) return tags
    const major = view.getUint8(3)
    if (major !== 3 && major !== 4) return tags
    const tagSize = synchsafe(view, 6)
    let offset = 10
    const limit = Math.min(10 + tagSize, view.byteLength)
    while (offset + 10 < limit) {
      const id = String.fromCharCode(
        view.getUint8(offset),
        view.getUint8(offset + 1),
        view.getUint8(offset + 2),
        view.getUint8(offset + 3)
      )
      if (!/^[A-Z0-9]{4}$/.test(id)) break
      const frameSize = major === 4 ? synchsafe(view, offset + 4) : view.getUint32(offset + 4)
      if (frameSize <= 0 || frameSize > limit) break
      const bodyStart = offset + 10
      const bodyEnd = Math.min(bodyStart + frameSize, limit)
      if (id.startsWith('T') && id !== 'TXXX' && bodyEnd > bodyStart) {
        const encoding = view.getUint8(bodyStart)
        const bytes = new Uint8Array(buffer, bodyStart + 1, bodyEnd - bodyStart - 1)
        const value = decodeText(bytes, encoding).replace(/\u0000+$/, '').trim()
        if (value) tags[id] = value
      }
      offset = bodyEnd
    }
  } catch {
    // Malformed tags are ignored; filename fallbacks take over.
  }
  return tags
}

function parseFileName(name = '') {
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim()
  const match = base.match(/^(.{2,60}?)\s[-–—]\s(.{1,80})$/)
  if (match) return { artist: match[1].trim(), title: match[2].trim() }
  return { artist: '', title: base || 'Untitled' }
}

function hashId(file) {
  const str = `${file.name}:${file.size}:${file.lastModified}`
  let hash = 0
  for (let i = 0; i < str.length; i += 1) hash = (hash * 31 + str.charCodeAt(i)) % 2147483647
  return `local_${hash.toString(36)}`
}

function readDuration(url) {
  return new Promise((resolve) => {
    let settled = false
    const audio = document.createElement('audio')
    audio.preload = 'metadata'
    const finish = (value) => {
      if (settled) return
      settled = true
      audio.removeAttribute('src')
      audio.load()
      resolve(value)
    }
    audio.addEventListener('loadedmetadata', () => {
      finish(Number.isFinite(audio.duration) ? audio.duration : 0)
    })
    audio.addEventListener('error', () => finish(0))
    setTimeout(() => finish(0), 8000)
    audio.src = url
  })
}

export async function importFile(file) {
  if (!isSupportedFile(file)) {
    throw new Error(`${file.name} is not a supported audio format.`)
  }
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error(`${file.name} is larger than the 120 MB import limit.`)
  }

  const id = hashId(file)
  let tags = {}
  try {
    const head = await file.slice(0, Math.min(file.size, 1024 * 512)).arrayBuffer()
    tags = parseID3(head)
  } catch {
    tags = {}
  }

  let duration = 0
  let probeUrl = ''
  try {
    probeUrl = URL.createObjectURL(file)
    duration = await readDuration(probeUrl)
  } catch {
    duration = 0
  } finally {
    if (probeUrl) URL.revokeObjectURL(probeUrl)
  }

  const fallback = parseFileName(file.name)
  const title = tags.TIT2 || fallback.title
  const artist = tags.TPE1 || fallback.artist || 'Unknown artist'
  const album = tags.TALB || ''
  const year = (tags.TDRC || tags.TYER || '').slice(0, 4)

  const track = {
    id,
    title,
    artist,
    album,
    artwork: '',
    duration,
    audioUrl: '',
    provider: 'local',
    providerLabel: 'Imported',
    albumId: '',
    sourceUrl: '',
    license: '',
    year,
    playable: true,
    fileName: file.name,
    mime: file.type || 'audio/mpeg',
    size: file.size,
    importedAt: Date.now(),
  }

  let persisted = true
  try {
    await putAudio({ id, name: file.name, mime: file.type || 'audio/mpeg', blob: file, size: file.size })
  } catch {
    persisted = false
    objectUrls.set(id, URL.createObjectURL(file))
  }

  return { track, persisted }
}

/** Resolve a playable URL for an imported track, caching the object URL. */
export async function resolveLocalAudio(track) {
  if (!track || track.provider !== 'local') throw new Error('Not an imported track.')
  const cached = objectUrls.get(track.id)
  if (cached) return cached
  const record = await getAudio(track.id)
  if (!record || !record.blob) {
    throw new Error('This imported file is no longer stored in this browser. Import it again to play it.')
  }
  const url = URL.createObjectURL(record.blob)
  objectUrls.set(track.id, url)
  return url
}

export function releaseLocalAudio(id) {
  const url = objectUrls.get(id)
  if (url) {
    URL.revokeObjectURL(url)
    objectUrls.delete(id)
  }
}

export function releaseAllLocalAudio() {
  objectUrls.forEach((url) => URL.revokeObjectURL(url))
  objectUrls.clear()
}

export async function deleteLocalAudio(id) {
  releaseLocalAudio(id)
  try {
    await deleteAudio(id)
  } catch {
    /* ignore */
  }
}

export const localProvider = {
  id: 'local',
  label: 'This device',
  requiresKey: false,
  isSupportedFile,
  importFile,
  resolveLocalAudio,
}
