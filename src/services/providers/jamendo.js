/**
 * Jamendo provider.
 *
 * Jamendo's public API requires a free `client_id` that you request from
 * https://devportal.jamendo.com. A static site cannot hide that identifier, so
 * SONORA never ships one: the listener pastes their own client ID in Settings.
 * It is stored locally in their browser and sent directly to Jamendo.
 *
 * This provider is therefore fully implemented but only becomes available once
 * a client ID is configured. It is never faked or silently substituted.
 */
import { getJamendoClientId } from '../settings'

const API = 'https://api.jamendo.com/v3.0'
const TIMEOUT = 15000

export class JamendoConfigError extends Error {
  constructor(message) {
    super(message)
    this.name = 'JamendoConfigError'
    this.code = 'JAMENDO_NOT_CONFIGURED'
  }
}

export function isConfigured() {
  return Boolean(getJamendoClientId())
}

function audioFormatFor(quality) {
  if (quality === 'low') return 'mp31'
  return 'mp32'
}

async function call(path, params, quality = 'high') {
  const clientId = getJamendoClientId()
  if (!clientId) {
    throw new JamendoConfigError('Add your free Jamendo client ID in Settings to search Jamendo.')
  }
  const url = new URL(`${API}/${path}/`)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', String(params.limit || 10))
  url.searchParams.set('audioformat', audioFormatFor(quality))
  url.searchParams.set('include', 'musicinfo')
  Object.entries(params).forEach(([key, value]) => {
    if (key === 'limit' || value == null || value === '') return
    url.searchParams.set(key, value)
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)
  let payload
  try {
    const response = await fetch(url.toString(), { signal: controller.signal })
    if (response.status === 401 || response.status === 403) {
      throw new Error('Jamendo rejected this client ID. Check it in Settings.')
    }
    if (!response.ok) throw new Error(`Jamendo responded with ${response.status}.`)
    payload = await response.json()
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The Jamendo request timed out.')
    throw error
  } finally {
    clearTimeout(timer)
  }

  const status = payload?.headers?.status
  if (status === 'failed') {
    const message = payload?.headers?.error_message || 'Jamendo could not complete this request.'
    if (/client/i.test(message)) throw new JamendoConfigError('Jamendo rejected this client ID. Check it in Settings.')
    throw new Error(message)
  }
  return Array.isArray(payload?.results) ? payload.results : []
}

function toTrack(item) {
  return {
    id: `jamendo:${item.id}`,
    title: item.name || 'Untitled',
    artist: item.artist_name || 'Unknown artist',
    album: item.album_name || '',
    artwork: item.album_image || item.image || '',
    duration: Number(item.duration) || 0,
    audioUrl: item.audio || '',
    provider: 'jamendo',
    providerLabel: 'Jamendo',
    albumId: item.album_id ? String(item.album_id) : '',
    sourceUrl: item.shareurl || '',
    license: item.license_ccurl || '',
    year: item.releasedate ? String(item.releasedate).slice(0, 4) : '',
    playable: Boolean(item.audio),
  }
}

function toAlbum(item) {
  return {
    id: String(item.id),
    provider: 'jamendo',
    title: item.name || 'Untitled',
    artist: item.artist_name || 'Unknown artist',
    artwork: item.image || '',
    year: item.releasedate ? String(item.releasedate).slice(0, 4) : '',
    license: item.license_ccurl || '',
  }
}

export async function searchTracks(term, { limit = 10, quality = 'high' } = {}) {
  const results = await call('tracks', { search: term, limit }, quality)
  return results.map(toTrack).filter((track) => track.playable)
}

export async function searchAlbums(term, { limit = 8, quality = 'high' } = {}) {
  const results = await call('albums', { search: term, limit }, quality)
  return results.map(toAlbum)
}

export async function searchArtists(term, { limit = 6, quality = 'high' } = {}) {
  const results = await call('artists', { search: term, limit }, quality)
  return results.map((item) => ({
    id: `jamendo:${item.id}`,
    provider: 'jamendo',
    name: item.name || 'Unknown artist',
    artwork: item.image || '',
  }))
}

export async function getAlbum(id, { quality = 'high' } = {}) {
  const tracks = await call('tracks', { album_id: id, limit: 40 }, quality)
  if (!tracks.length) throw new Error('This Jamendo album has no streamable tracks.')
  const mapped = tracks.map(toTrack)
  const first = mapped[0]
  return {
    id: String(id),
    provider: 'jamendo',
    title: first.album || 'Album',
    artist: first.artist,
    artwork: first.artwork,
    year: first.year,
    sourceUrl: first.sourceUrl,
    description: '',
    tracks: mapped,
  }
}

export async function getArtistTracks(name, { limit = 20, quality = 'high' } = {}) {
  const results = await call('tracks', { artist_name: name, limit }, quality)
  return { tracks: results.map(toTrack).filter((t) => t.playable), albums: [] }
}

export const jamendoProvider = {
  id: 'jamendo',
  label: 'Jamendo',
  requiresKey: true,
  isConfigured,
  searchTracks,
  searchAlbums,
  searchArtists,
  getAlbum,
  getArtistTracks,
}
