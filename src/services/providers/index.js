/** Provider registry and fan-out search. */
import { archiveProvider } from './archive'
import { jamendoProvider, JamendoConfigError } from './jamendo'
import { localProvider } from './local'
import { loadSettings } from '../settings'

export const PROVIDERS = {
  archive: archiveProvider,
  jamendo: jamendoProvider,
  local: localProvider,
}

export function providerLabel(id) {
  return PROVIDERS[id]?.label || 'Unknown source'
}

export const PROVIDER_NOTES = {
  archive: 'Public, openly licensed recordings streamed from archive.org.',
  jamendo: 'Requires a free Jamendo client ID added in Settings.',
  local: 'Audio files you import from this computer.',
}

/** Fan out a query across every enabled provider, tolerating partial failure. */
export async function searchEverything(term, { limit = 8, quality = 'high' } = {}) {
  const settings = loadSettings()
  const query = term.trim()
  const result = { tracks: [], albums: [], artists: [], notices: [] }
  if (!query) return result

  const tasks = []
  if (settings.providerArchive) {
    tasks.push(
      archiveProvider.searchTracks(query, { limit, quality }).then(
        (tracks) => {
          result.tracks.push(...tracks)
        },
        (error) => {
          result.notices.push({ provider: 'archive', message: error.message || 'Internet Archive search failed.' })
        }
      ),
      archiveProvider.searchAlbums(query, { limit: Math.ceil(limit / 2) }).then(
        (albums) => {
          result.albums.push(...albums)
        },
        () => {}
      ),
      archiveProvider.searchArtists(query, { limit: 6 }).then(
        (artists) => {
          result.artists.push(...artists)
        },
        () => {}
      )
    )
  }

  if (settings.providerJamendo && jamendoProvider.isConfigured()) {
    tasks.push(
      jamendoProvider.searchTracks(query, { limit, quality }).then(
        (tracks) => {
          result.tracks.push(...tracks)
        },
        (error) => {
          if (error instanceof JamendoConfigError) return
          result.notices.push({ provider: 'jamendo', message: error.message || 'Jamendo search failed.' })
        }
      ),
      jamendoProvider.searchAlbums(query, { limit: 4, quality }).then(
        (albums) => {
          result.albums.push(...albums)
        },
        () => {}
      ),
      jamendoProvider.searchArtists(query, { limit: 4, quality }).then(
        (artists) => {
          result.artists.push(...artists)
        },
        () => {}
      )
    )
  } else if (settings.providerJamendo && query) {
    result.notices.push({
      provider: 'jamendo',
      message: 'Jamendo is enabled but not configured. Add a client ID in Settings to include it in search.',
      config: true,
    })
  }

  await Promise.all(tasks)
  return result
}

export async function loadAlbum(provider, id, { quality = 'high' } = {}) {
  if (provider === 'jamendo') return jamendoProvider.getAlbum(id, { quality })
  if (provider === 'archive') return archiveProvider.getAlbum(id, { quality })
  throw new Error('Unsupported album source.')
}

export async function loadArtist(provider, name, { quality = 'high' } = {}) {
  if (provider === 'jamendo') return jamendoProvider.getArtistTracks(name, { quality })
  if (provider === 'archive') return archiveProvider.getArtistTracks(name, { quality })
  return { tracks: [], albums: [] }
}

export { archiveProvider, jamendoProvider, localProvider, JamendoConfigError }
