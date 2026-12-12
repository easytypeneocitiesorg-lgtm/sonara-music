/**
 * Internet Archive provider.
 *
 * Uses only public, documented endpoints that send permissive CORS headers:
 *   - https://archive.org/advancedsearch.php   (search index)
 *   - https://archive.org/metadata/{id}        (file manifest)
 *   - https://archive.org/download/{id}/{file} (audio stream)
 *   - https://archive.org/services/img/{id}    (artwork)
 *
 * Results are restricted to the `audio_music` collection and to items that
 * declare a licence, so SONORA only surfaces recordings that are publicly
 * streamable. Each track keeps its licence URL and source page so attribution
 * is always one click away.
 */
import { artistName } from '../format'

const BASE = 'https://archive.org'
const COLLECTION = 'audio_music'
const TIMEOUT = 18000

const memo = new Map()
const inflight = new Map()
const TTL = 1000 * 60 * 10

const SEARCH_FIELDS = [
  'identifier',
  'title',
  'creator',
  'licenseurl',
  'year',
  'publicdate',
  'downloads',
  'subject',
  'description',
  'runtime',
]

function cacheGet(key) {
  const hit = memo.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > TTL) {
    memo.delete(key)
    return null
  }
  return hit.value
}

function cacheSet(key, value) {
  memo.set(key, { at: Date.now(), value })
}

async function requestJSON(url) {
  const existing = inflight.get(url)
  if (existing) return existing
  const task = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT)
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) {
        throw new Error(`Internet Archive responded with ${response.status}.`)
      }
      return await response.json()
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('The Internet Archive request timed out.')
      throw error
    } finally {
      clearTimeout(timer)
      inflight.delete(url)
    }
  })()
  inflight.set(url, task)
  return task
}

function text(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(', ')
  return value == null ? '' : String(value)
}

/** Strip Lucene control characters so user input cannot break the query. */
function sanitizeTerm(term) {
  return String(term || '')
    .replace(/[()[\]{}"^~:\\/!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}

function searchUrl({ term = '', subject = '', creator = '', rows = 12, sort = 'downloads desc', page = 1 }) {
  const clauses = [`mediatype:(audio)`, `collection:(${COLLECTION})`, 'licenseurl:*']
  const cleanTerm = sanitizeTerm(term)
  if (cleanTerm) clauses.push(`(${cleanTerm})`)
  if (subject) clauses.push(`subject:(${sanitizeTerm(subject)})`)
  if (creator) clauses.push(`creator:("${sanitizeTerm(creator)}")`)

  const params = new URLSearchParams()
  params.set('q', clauses.join(' AND '))
  SEARCH_FIELDS.forEach((field) => params.append('fl[]', field))
  params.set('rows', String(rows))
  params.set('page', String(page))
  params.set('output', 'json')
  if (sort) params.set('sort[]', sort)
  return `${BASE}/advancedsearch.php?${params.toString()}`
}

export async function searchItems({ term = '', subject = '', creator = '', rows = 12, sort = 'downloads desc' } = {}) {
  const url = searchUrl({ term, subject, creator, rows, sort })
  const cached = cacheGet(url)
  if (cached) return cached
  const payload = await requestJSON(url)
  const docs = payload?.response?.docs
  const items = Array.isArray(docs) ? docs.filter((doc) => doc && doc.identifier) : []
  cacheSet(url, items)
  return items
}

export async function fetchMetadata(identifier) {
  const url = `${BASE}/metadata/${encodeURIComponent(identifier)}`
  const cached = cacheGet(url)
  if (cached) return cached
  const payload = await requestJSON(url)
  cacheSet(url, payload)
  return payload
}

function parseLength(value) {
  if (value == null) return 0
  if (typeof value === 'number') return value
  const str = String(value).trim()
  if (!str) return 0
  if (str.includes(':')) {
    const parts = str.split(':').map((n) => Number(n))
    if (parts.some((n) => !Number.isFinite(n))) return 0
    return parts.reduce((acc, part) => acc * 60 + part, 0)
  }
  const num = Number(str)
  return Number.isFinite(num) ? num : 0
}

function cleanFileName(name = '') {
  return name
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const AUDIO_EXT = /\.(mp3|ogg|oga|m4a|aac|flac|wav)$/i

function audioFiles(files = []) {
  return files.filter((file) => {
    if (!file || !file.name) return false
    if (!AUDIO_EXT.test(file.name)) return false
    if (file.name.startsWith('._')) return false
    return true
  })
}

function pickFile(files, quality = 'high') {
  const candidates = audioFiles(files)
  if (!candidates.length) return null
  const score = (file) => {
    const name = file.name.toLowerCase()
    let value = 0
    if (name.endsWith('.mp3')) value += 40
    else if (name.endsWith('.m4a')) value += 30
    else if (name.endsWith('.ogg') || name.endsWith('.oga')) value += 25
    else if (name.endsWith('.flac')) value += 20
    else value += 5
    if (name.includes('_64kb')) value += quality === 'low' ? 30 : -6
    if (name.includes('_vbr')) value += quality === 'high' ? 14 : 4
    const size = Number(file.size) || 0
    if (quality === 'high' && size) value += Math.min(10, Math.log10(size))
    return value
  }
  return [...candidates].sort((a, b) => score(b) - score(a))[0]
}

export function buildTrack(identifier, file, meta, doc = {}) {
  const metadata = meta?.metadata || doc || {}
  const title = text(file.title) || cleanFileName(file.name) || text(metadata.title) || 'Untitled'
  const duration = parseLength(file.length)
  return {
    id: `archive:${identifier}:${file.name}`,
    title,
    artist: artistName(metadata.creator || doc.creator),
    album: text(metadata.title || doc.title) || identifier,
    artwork: `${BASE}/services/img/${encodeURIComponent(identifier)}`,
    duration,
    audioUrl: `${BASE}/download/${encodeURIComponent(identifier)}/${file.name.split('/').map(encodeURIComponent).join('/')}`,
    provider: 'archive',
    providerLabel: 'Internet Archive',
    albumId: identifier,
    sourceUrl: `${BASE}/details/${encodeURIComponent(identifier)}`,
    license: text(metadata.licenseurl || doc.licenseurl),
    year: text(metadata.year || doc.year),
    playable: true,
  }
}

/** Collapse encoding variants ("song_64kb.mp3", "song.mp3") to one logical track. */
function fileGroupKey(file) {
  return String(file.name || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[\s_-]*(?:64|96|128|160|192|256|320)\s*kbps?$/, '')
    .replace(/[\s_-]*(?:64|96|128|160|192|256|320)\s*kb$/, '')
    .replace(/[^a-z0-9]+/g, '')
}

function tracksFromMeta(identifier, meta, doc, { max = 1, quality = 'high' } = {}) {
  const files = audioFiles(meta?.files).sort((a, b) => (a.name > b.name ? 1 : -1))
  if (!files.length) return []
  const chosen = pickFile(files, quality)
  if (!chosen) return []
  if (max === 1) return [buildTrack(identifier, chosen, meta, doc)]

  // One entry per logical track: multiple encodings of the same recording are
  // common in archive items, and listing every variant duplicates the album.
  const groups = new Map()
  files.forEach((file) => {
    const key = fileGroupKey(file) || file.name
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(file)
  })
  const picked = []
  for (const group of groups.values()) {
    if (picked.length >= max) break
    const best = pickFile(group, quality)
    if (best) picked.push(best)
  }
  return picked.map((file) => buildTrack(identifier, file, meta, doc))
}

export async function searchTracks(term, { limit = 12, quality = 'high', sort = 'downloads desc', subject = '' } = {}) {
  // Over-fetch slightly: some items hold only non-streamable formats and drop out.
  const rows = Math.min(30, Math.ceil(limit * 1.6))
  const docs = await searchItems({ term, subject, rows, sort })
  const settled = await Promise.allSettled(docs.map((doc) => fetchMetadata(doc.identifier)))
  const tracks = []
  settled.forEach((result, index) => {
    if (result.status !== 'fulfilled' || !result.value) return
    if (tracks.length >= limit) return
    const track = tracksFromMeta(docs[index].identifier, result.value, docs[index], { max: 1, quality })[0]
    if (track) tracks.push(track)
  })
  return tracks
}

export async function getAlbum(identifier, { quality = 'high', max = 60 } = {}) {
  const meta = await fetchMetadata(identifier)
  if (!meta || !meta.metadata) throw new Error('That recording could not be loaded from the Internet Archive.')
  const metadata = meta.metadata
  const tracks = tracksFromMeta(identifier, meta, metadata, { max, quality })
  if (!tracks.length) throw new Error('This item does not contain streamable audio files.')
  return {
    id: identifier,
    provider: 'archive',
    title: text(metadata.title) || identifier,
    artist: artistName(metadata.creator),
    artwork: `${BASE}/services/img/${encodeURIComponent(identifier)}`,
    year: text(metadata.year || metadata.publicdate).slice(0, 4),
    license: text(metadata.licenseurl),
    description: text(metadata.description),
    sourceUrl: `${BASE}/details/${encodeURIComponent(identifier)}`,
    tracks,
  }
}

export async function searchAlbums(term, { limit = 10, sort = 'downloads desc' } = {}) {
  const docs = await searchItems({ term, rows: limit, sort })
  return docs.map((doc) => ({
    id: doc.identifier,
    provider: 'archive',
    title: text(doc.title) || doc.identifier,
    artist: artistName(doc.creator),
    artwork: `${BASE}/services/img/${encodeURIComponent(doc.identifier)}`,
    year: text(doc.year).slice(0, 4),
    license: text(doc.licenseurl),
    trackCount: undefined,
  }))
}

export async function searchArtists(term, { limit = 8 } = {}) {
  const docs = await searchItems({ term, rows: Math.max(limit * 3, 12) })
  const seen = new Map()
  docs.forEach((doc) => {
    const name = artistName(doc.creator)
    if (!name || name === 'Unknown artist') return
    const key = name.toLowerCase()
    if (seen.has(key)) return
    seen.set(key, {
      id: name,
      provider: 'archive',
      name,
      artwork: `${BASE}/services/img/${encodeURIComponent(doc.identifier)}`,
    })
  })
  return [...seen.values()].slice(0, limit)
}

export async function getArtistTracks(name, { limit = 15, quality = 'high' } = {}) {
  const docs = await searchItems({ creator: name, rows: limit, sort: 'downloads desc' })
  const settled = await Promise.allSettled(docs.map((doc) => fetchMetadata(doc.identifier)))
  const tracks = []
  settled.forEach((result, index) => {
    if (result.status !== 'fulfilled' || !result.value) return
    const track = tracksFromMeta(docs[index].identifier, result.value, docs[index], { max: 1, quality })[0]
    if (track) tracks.push(track)
  })
  return { tracks, albums: await searchAlbumsByCreator(name, limit) }
}

async function searchAlbumsByCreator(name, limit = 8) {
  const docs = await searchItems({ creator: name, rows: limit })
  return docs.map((doc) => ({
    id: doc.identifier,
    provider: 'archive',
    title: text(doc.title) || doc.identifier,
    artist: artistName(doc.creator),
    artwork: `${BASE}/services/img/${encodeURIComponent(doc.identifier)}`,
    year: text(doc.year).slice(0, 4),
    license: text(doc.licenseurl),
  }))
}

export async function getTracksBySubject(subject, { limit = 10, quality = 'high', sort = 'downloads desc' } = {}) {
  const docs = await searchItems({ subject, rows: limit, sort })
  const settled = await Promise.allSettled(docs.map((doc) => fetchMetadata(doc.identifier)))
  const tracks = []
  settled.forEach((result, index) => {
    if (result.status !== 'fulfilled' || !result.value) return
    const track = tracksFromMeta(docs[index].identifier, result.value, docs[index], { max: 1, quality })[0]
    if (track) tracks.push(track)
  })
  return tracks
}

export const archiveProvider = {
  id: 'archive',
  label: 'Internet Archive',
  requiresKey: false,
  searchTracks,
  searchAlbums,
  searchArtists,
  getAlbum,
  getArtistTracks,
  getTracksBySubject,
}
