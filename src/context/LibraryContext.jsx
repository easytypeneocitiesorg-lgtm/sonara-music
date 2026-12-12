/**
 * Library state: saved music, playlists and listening history.
 *
 * Everything here is device-local. There is no account, no sync and no server.
 * Data is written to localStorage (guarded, with an in-memory fallback) and
 * restored on load; malformed payloads are discarded rather than crashing.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { asArray, asObject, readJSON, writeJSON, removeKey } from '../services/storage'
import { deleteLocalAudio } from '../services/providers/local'
import { uid } from '../services/format'

const LIBRARY_KEY = 'sonora.library.v1'
const RECENT_LIMIT = 40

const EMPTY = {
  likedTracks: [],
  likedAlbums: [],
  followedArtists: [],
  playlists: [],
  recent: [],
  imports: [],
}

function sanitizeTrack(track) {
  if (!track || typeof track !== 'object' || !track.id) return null
  return {
    id: String(track.id),
    title: String(track.title || 'Untitled'),
    artist: String(track.artist || 'Unknown artist'),
    album: track.album ? String(track.album) : '',
    artwork: track.artwork ? String(track.artwork) : '',
    duration: Number(track.duration) || 0,
    audioUrl: track.audioUrl ? String(track.audioUrl) : '',
    provider: ['archive', 'jamendo', 'local'].includes(track.provider) ? track.provider : 'archive',
    providerLabel: track.providerLabel ? String(track.providerLabel) : undefined,
    albumId: track.albumId ? String(track.albumId) : '',
    sourceUrl: track.sourceUrl ? String(track.sourceUrl) : '',
    license: track.license ? String(track.license) : '',
    year: track.year ? String(track.year) : '',
    playable: track.playable !== false,
    fileName: track.fileName ? String(track.fileName) : undefined,
    size: Number(track.size) || undefined,
    importedAt: Number(track.importedAt) || undefined,
  }
}

function sanitizeTracks(list) {
  return asArray(list).map(sanitizeTrack).filter(Boolean)
}

function sanitizePlaylist(raw) {
  const data = asObject(raw)
  if (!data.id || !data.name) return null
  return {
    id: String(data.id),
    name: String(data.name).slice(0, 80),
    description: data.description ? String(data.description).slice(0, 200) : '',
    tracks: sanitizeTracks(data.tracks),
    createdAt: Number(data.createdAt) || Date.now(),
    updatedAt: Number(data.updatedAt) || Date.now(),
  }
}

function loadLibrary() {
  const raw = asObject(readJSON(LIBRARY_KEY, EMPTY))
  return {
    likedTracks: sanitizeTracks(raw.likedTracks),
    likedAlbums: asArray(raw.likedAlbums).filter((album) => album && album.id),
    followedArtists: asArray(raw.followedArtists).filter((artist) => artist && (artist.id || artist.name)),
    playlists: asArray(raw.playlists).map(sanitizePlaylist).filter(Boolean),
    recent: asArray(raw.recent)
      .filter((entry) => entry && entry.track && entry.track.id)
      .map((entry) => ({ track: sanitizeTrack(entry.track), playedAt: Number(entry.playedAt) || Date.now() }))
      .filter((entry) => entry.track),
    imports: sanitizeTracks(raw.imports),
  }
}

function sameId(a, b) {
  return a === b
}

const LibraryContext = createContext(null)

export function LibraryProvider({ children }) {
  const [library, setLibrary] = useState(() => loadLibrary())
  const hydrated = useRef(false)

  useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true
      return
    }
    writeJSON(LIBRARY_KEY, library)
  }, [library])

  const isLiked = useCallback((id) => library.likedTracks.some((track) => sameId(track.id, id)), [library.likedTracks])

  const toggleLike = useCallback((track) => {
    const clean = sanitizeTrack(track)
    if (!clean) return false
    let added = false
    setLibrary((current) => {
      const exists = current.likedTracks.some((item) => item.id === clean.id)
      added = !exists
      return {
        ...current,
        likedTracks: exists
          ? current.likedTracks.filter((item) => item.id !== clean.id)
          : [clean, ...current.likedTracks],
      }
    })
    return added
  }, [])

  const isAlbumLiked = useCallback((id) => library.likedAlbums.some((album) => album.id === id), [library.likedAlbums])

  const toggleAlbum = useCallback((album) => {
    if (!album || !album.id) return false
    let added = false
    setLibrary((current) => {
      const exists = current.likedAlbums.some((item) => item.id === album.id)
      added = !exists
      return {
        ...current,
        likedAlbums: exists
          ? current.likedAlbums.filter((item) => item.id !== album.id)
          : [{ ...album }, ...current.likedAlbums],
      }
    })
    return added
  }, [])

  const isFollowing = useCallback(
    (name) => library.followedArtists.some((artist) => artist.name?.toLowerCase() === String(name).toLowerCase()),
    [library.followedArtists]
  )

  const toggleArtist = useCallback((artist) => {
    if (!artist || !artist.name) return false
    let added = false
    setLibrary((current) => {
      const exists = current.followedArtists.some((item) => item.name?.toLowerCase() === artist.name.toLowerCase())
      added = !exists
      return {
        ...current,
        followedArtists: exists
          ? current.followedArtists.filter((item) => item.name?.toLowerCase() !== artist.name.toLowerCase())
          : [{ ...artist }, ...current.followedArtists],
      }
    })
    return added
  }, [])

  const createPlaylist = useCallback((name = 'New playlist') => {
    const playlist = {
      id: uid('pl'),
      name: String(name).trim().slice(0, 80) || 'New playlist',
      description: '',
      tracks: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    setLibrary((current) => ({ ...current, playlists: [playlist, ...current.playlists] }))
    return playlist
  }, [])

  const renamePlaylist = useCallback((id, name) => {
    const clean = String(name).trim().slice(0, 80)
    if (!clean) return false
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) =>
        playlist.id === id ? { ...playlist, name: clean, updatedAt: Date.now() } : playlist
      ),
    }))
    return true
  }, [])

  const describePlaylist = useCallback((id, description) => {
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) =>
        playlist.id === id
          ? { ...playlist, description: String(description).slice(0, 200), updatedAt: Date.now() }
          : playlist
      ),
    }))
  }, [])

  const deletePlaylist = useCallback((id) => {
    setLibrary((current) => ({ ...current, playlists: current.playlists.filter((playlist) => playlist.id !== id) }))
  }, [])

  const addTracksToPlaylist = useCallback((id, tracks) => {
    const incoming = sanitizeTracks(Array.isArray(tracks) ? tracks : [tracks])
    if (!incoming.length) return 0
    let addedCount = 0
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) => {
        if (playlist.id !== id) return playlist
        const existing = new Set(playlist.tracks.map((track) => track.id))
        const fresh = incoming.filter((track) => !existing.has(track.id))
        addedCount = fresh.length
        if (!fresh.length) return playlist
        return { ...playlist, tracks: [...playlist.tracks, ...fresh], updatedAt: Date.now() }
      }),
    }))
    return addedCount
  }, [])

  const removeTrackFromPlaylist = useCallback((playlistId, trackId) => {
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) =>
        playlist.id === playlistId
          ? { ...playlist, tracks: playlist.tracks.filter((track) => track.id !== trackId), updatedAt: Date.now() }
          : playlist
      ),
    }))
  }, [])

  const movePlaylistTrack = useCallback((playlistId, trackId, direction) => {
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist
        const index = playlist.tracks.findIndex((track) => track.id === trackId)
        const target = index + direction
        if (index < 0 || target < 0 || target >= playlist.tracks.length) return playlist
        const tracks = [...playlist.tracks]
        const [moved] = tracks.splice(index, 1)
        tracks.splice(target, 0, moved)
        return { ...playlist, tracks, updatedAt: Date.now() }
      }),
    }))
  }, [])

  const addRecent = useCallback((track) => {
    const clean = sanitizeTrack(track)
    if (!clean) return
    setLibrary((current) => {
      const rest = current.recent.filter((entry) => entry.track.id !== clean.id)
      return { ...current, recent: [{ track: clean, playedAt: Date.now() }, ...rest].slice(0, RECENT_LIMIT) }
    })
  }, [])

  const clearRecent = useCallback(() => {
    setLibrary((current) => ({ ...current, recent: [] }))
  }, [])

  const addImports = useCallback((tracks) => {
    const clean = sanitizeTracks(Array.isArray(tracks) ? tracks : [tracks])
    if (!clean.length) return 0
    let added = 0
    setLibrary((current) => {
      const existing = new Set(current.imports.map((track) => track.id))
      const fresh = clean.filter((track) => !existing.has(track.id))
      added = fresh.length
      return { ...current, imports: [...fresh, ...current.imports] }
    })
    return added
  }, [])

  const removeImport = useCallback(async (trackId) => {
    setLibrary((current) => ({
      ...current,
      imports: current.imports.filter((track) => track.id !== trackId),
      likedTracks: current.likedTracks.filter((track) => track.id !== trackId),
      playlists: current.playlists.map((playlist) => ({
        ...playlist,
        tracks: playlist.tracks.filter((track) => track.id !== trackId),
      })),
      recent: current.recent.filter((entry) => entry.track.id !== trackId),
    }))
    await deleteLocalAudio(trackId)
  }, [])

  const clearLibrary = useCallback(async () => {
    const imports = library.imports
    await Promise.all(imports.map((track) => deleteLocalAudio(track.id)))
    setLibrary({ ...EMPTY })
    removeKey(LIBRARY_KEY)
  }, [library.imports])

  const playlistById = useCallback((id) => library.playlists.find((playlist) => playlist.id === id), [library.playlists])

  const value = useMemo(
    () => ({
      ...library,
      isLiked,
      toggleLike,
      isAlbumLiked,
      toggleAlbum,
      isFollowing,
      toggleArtist,
      createPlaylist,
      renamePlaylist,
      describePlaylist,
      deletePlaylist,
      addTracksToPlaylist,
      removeTrackFromPlaylist,
      movePlaylistTrack,
      addRecent,
      clearRecent,
      addImports,
      removeImport,
      clearLibrary,
      playlistById,
    }),
    [
      library,
      isLiked,
      toggleLike,
      isAlbumLiked,
      toggleAlbum,
      isFollowing,
      toggleArtist,
      createPlaylist,
      renamePlaylist,
      describePlaylist,
      deletePlaylist,
      addTracksToPlaylist,
      removeTrackFromPlaylist,
      movePlaylistTrack,
      addRecent,
      clearRecent,
      addImports,
      removeImport,
      clearLibrary,
      playlistById,
    ]
  )

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary() {
  const context = useContext(LibraryContext)
  if (!context) throw new Error('useLibrary must be used inside LibraryProvider')
  return context
}
