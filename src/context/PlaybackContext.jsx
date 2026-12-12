/**
 * Playback engine.
 *
 * One HTMLAudioElement lives for the lifetime of the app, owned by this
 * provider above the router, so audio keeps playing across page changes and is
 * never recreated. Queue, shuffle, repeat, seek, volume, Media Session and
 * error states are all handled here.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useSettings } from './SettingsContext'
import { useLibrary } from './LibraryContext'
import { useToast } from './ToastContext'
import { resolveLocalAudio } from '../services/providers/local'
import { clamp } from '../services/format'

const PlaybackContext = createContext(null)

const REPEAT_ORDER = ['off', 'all', 'one']

export function PlaybackProvider({ children }) {
  const { settings, update } = useSettings()
  const { addRecent } = useLibrary()
  const { notify } = useToast()

  const [audio] = useState(() => {
    const element = new Audio()
    element.preload = 'metadata'
    return element
  })

  const [queue, setQueue] = useState([])
  const [index, setIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(settings.volume)
  const [muted, setMutedState] = useState(settings.muted)
  const [shuffle, setShuffleState] = useState(settings.shuffle)
  const [repeat, setRepeatState] = useState(settings.repeat)
  const [queueOpen, setQueueOpen] = useState(false)
  const [sourceLabel, setSourceLabel] = useState('')

  const stateRef = useRef({})
  stateRef.current = { queue, index, playing, shuffle, repeat }

  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const tokenRef = useRef(0)
  const playedRef = useRef(new Set())
  const activeTrackRef = useRef(null)

  const currentTrack = index >= 0 && index < queue.length ? queue[index] : null
  activeTrackRef.current = currentTrack

  const applyMediaSession = useCallback((track) => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'SONORA',
        artwork: track.artwork ? [{ src: track.artwork, sizes: '512x512' }] : [],
      })
    } catch {
      /* Media Session metadata is optional */
    }
  }, [])

  const loadTrack = useCallback(
    async (track, { autoplay = true } = {}) => {
      if (!track) return
      tokenRef.current += 1
      const token = tokenRef.current
      setError(null)
      setLoading(true)
      setPosition(0)
      setDuration(Number(track.duration) || 0)

      try {
        let url = track.audioUrl
        if (track.provider === 'local') {
          url = await resolveLocalAudio(track)
        }
        if (token !== tokenRef.current) return
        if (!url) throw new Error('No audio stream is available for this recording.')

        audio.pause()
        audio.src = url
        audio.currentTime = 0
        try {
          audio.load()
        } catch {
          /* some browsers throw on rapid source swaps */
        }

        activeTrackRef.current = track
        applyMediaSession(track)
        addRecent(track)

        if (autoplay) {
          try {
            await audio.play()
            setLoading(false)
          } catch (playError) {
            if (token !== tokenRef.current) return
            setLoading(false)
            setPlaying(false)
            const message =
              playError && playError.name === 'NotAllowedError'
                ? 'Your browser blocked autoplay. Press play to start this track.'
                : 'This track could not be played. It may be unavailable or in an unsupported format.'
            setError({ message, track })
            notify(message, { tone: 'warn' })
          }
        } else {
          setLoading(false)
        }
      } catch (loadError) {
        if (token !== tokenRef.current) return
        setLoading(false)
        setPlaying(false)
        setError({
          message: loadError.message || 'This track could not be loaded.',
          track,
        })
        notify(loadError.message || 'This track could not be loaded.', { tone: 'warn' })
      }
    },
    [addRecent, applyMediaSession, audio, notify]
  )

  const playAt = useCallback(
    (targetIndex, { autoplay = true } = {}) => {
      const { queue: list } = stateRef.current
      const track = list[targetIndex]
      if (!track) return
      setIndex(targetIndex)
      loadTrack(track, { autoplay })
    },
    [loadTrack]
  )

  const playQueue = useCallback(
    (tracks, startIndex = 0, label = '') => {
      const clean = (Array.isArray(tracks) ? tracks : []).filter((track) => track && track.id)
      if (!clean.length) {
        notify('There is nothing playable in this selection.', { tone: 'warn' })
        return
      }
      const start = clamp(startIndex, 0, clean.length - 1)
      playedRef.current.clear()
      setQueue(clean)
      setIndex(start)
      setSourceLabel(label)
      loadTrack(clean[start])
    },
    [loadTrack, notify]
  )

  const playTrack = useCallback(
    (track, contextTracks) => {
      if (!track) return
      const list = Array.isArray(contextTracks) && contextTracks.length ? contextTracks : [track]
      const start = Math.max(0, list.findIndex((item) => item.id === track.id))
      playQueue(list, start)
    },
    [playQueue]
  )

  const togglePlay = useCallback(() => {
    const { queue: list, index: at } = stateRef.current
    if (!list.length) {
      notify('Choose a track to start listening.', { tone: 'warn' })
      return
    }
    if (!audio.src) {
      playAt(at >= 0 ? at : 0)
      return
    }
    if (audio.paused) {
      audio
        .play()
        .then(() => setError(null))
        .catch(() => {
          setError({ message: 'Playback was blocked by the browser. Press play again.', track: activeTrackRef.current })
        })
    } else {
      audio.pause()
    }
  }, [audio, notify, playAt])

  const pause = useCallback(() => {
    audio.pause()
  }, [audio])

  const seek = useCallback(
    (seconds) => {
      if (!Number.isFinite(seconds)) return
      const target = clamp(seconds, 0, audio.duration || duration || 0)
      try {
        audio.currentTime = target
        setPosition(target)
      } catch {
        /* seeking before metadata is ready is a no-op */
      }
    },
    [audio, duration]
  )

  const next = useCallback(
    (auto = false) => {
      const { queue: list, index: at, repeat: repeatMode, shuffle: shuffleOn } = stateRef.current
      if (!list.length) return

      if (repeatMode === 'one' && auto) {
        seek(0)
        audio.play().catch(() => {})
        return
      }

      if (shuffleOn && list.length > 1) {
        const played = playedRef.current
        const currentId = list[at]?.id
        if (currentId) played.add(currentId)
        let candidates = list.map((_, i) => i).filter((i) => i !== at && !played.has(list[i].id))
        if (!candidates.length) {
          played.clear()
          if (currentId) played.add(currentId)
          candidates = list.map((_, i) => i).filter((i) => i !== at)
        }
        if (!candidates.length) return
        playAt(candidates[Math.floor(Math.random() * candidates.length)], { autoplay: !auto || settingsRef.current.autoplayNext })
        return
      }

      if (at + 1 < list.length) {
        playAt(at + 1, { autoplay: !auto || settingsRef.current.autoplayNext })
        return
      }
      if (repeatMode === 'all' && list.length) {
        playAt(0, { autoplay: !auto || settingsRef.current.autoplayNext })
        return
      }
      if (!auto) {
        playAt(0, { autoplay: false })
      }
      setPlaying(false)
    },
    [audio, playAt, seek]
  )

  const previous = useCallback(() => {
    const { queue: list, index: at, repeat: repeatMode } = stateRef.current
    if (!list.length) return
    if (audio.currentTime > 3) {
      seek(0)
      return
    }
    if (at > 0) {
      playAt(at - 1)
      return
    }
    if (repeatMode === 'all') {
      playAt(list.length - 1)
      return
    }
    seek(0)
  }, [audio, playAt, seek])

  const stop = useCallback(() => {
    tokenRef.current += 1
    audio.pause()
    audio.removeAttribute('src')
    try {
      audio.load()
    } catch {
      /* ignore */
    }
    setPlaying(false)
    setLoading(false)
    setPosition(0)
    setDuration(0)
  }, [audio])

  const clearQueue = useCallback(() => {
    setQueue([])
    setIndex(-1)
    setSourceLabel('')
    playedRef.current.clear()
    stop()
  }, [stop])

  const enqueue = useCallback(
    (track) => {
      if (!track || !track.id) return false
      const { queue: list, index: at } = stateRef.current
      if (list.some((item) => item.id === track.id)) return false
      const nextQueue = [...list, track]
      setQueue(nextQueue)
      if (!list.length) {
        setIndex(0)
        loadTrack(track)
      } else if (at < 0) {
        setIndex(0)
      }
      return true
    },
    [loadTrack]
  )

  const playNext = useCallback(
    (track) => {
      if (!track || !track.id) return false
      const { queue: list, index: at } = stateRef.current
      if (!list.length) {
        playQueue([track], 0)
        return true
      }
      const without = list.filter((item) => item.id !== track.id)
      const insertAt = Math.max(0, Math.min(at + 1, without.length))
      const nextQueue = [...without.slice(0, insertAt), track, ...without.slice(insertAt)]
      setQueue(nextQueue)
      if (at >= insertAt) setIndex(at + 1)
      return true
    },
    [playQueue]
  )

  const removeFromQueue = useCallback(
    (targetIndex) => {
      const { queue: list, index: at, playing: isPlaying } = stateRef.current
      if (targetIndex < 0 || targetIndex >= list.length) return
      const nextQueue = list.filter((_, i) => i !== targetIndex)
      setQueue(nextQueue)

      if (!nextQueue.length) {
        setIndex(-1)
        stop()
        return
      }
      if (targetIndex < at) {
        setIndex(at - 1)
        return
      }
      if (targetIndex === at) {
        const newIndex = Math.min(at, nextQueue.length - 1)
        setIndex(newIndex)
        if (isPlaying) loadTrack(nextQueue[newIndex])
        else stop()
      }
    },
    [loadTrack, stop]
  )

  const jumpTo = useCallback((targetIndex) => playAt(targetIndex), [playAt])

  const toggleShuffle = useCallback(() => {
    setShuffleState((current) => {
      const nextValue = !current
      playedRef.current.clear()
      update({ shuffle: nextValue })
      return nextValue
    })
  }, [update])

  const cycleRepeat = useCallback(() => {
    setRepeatState((current) => {
      const nextValue = REPEAT_ORDER[(REPEAT_ORDER.indexOf(current) + 1) % REPEAT_ORDER.length]
      update({ repeat: nextValue })
      return nextValue
    })
  }, [update])

  const setVolume = useCallback(
    (value) => {
      const next = clamp(value, 0, 1)
      setVolumeState(next)
      setMutedState(next === 0 ? true : false)
      audio.volume = next
      audio.muted = next === 0
      update({ volume: next, muted: next === 0 })
    },
    [audio, update]
  )

  const toggleMute = useCallback(() => {
    setMutedState((current) => {
      const nextValue = !current
      audio.muted = nextValue
      update({ muted: nextValue })
      return nextValue
    })
  }, [audio, update])

  const retry = useCallback(() => {
    if (activeTrackRef.current) loadTrack(activeTrackRef.current)
  }, [loadTrack])

  // Audio element wiring. Handlers read refs so listeners are attached once.
  const handlersRef = useRef({})
  handlersRef.current = {
    next,
    previous,
  }

  useEffect(() => {
    const onTime = () => setPosition(audio.currentTime || 0)
    const onDuration = () => setDuration(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0)
    const onPlay = () => {
      setPlaying(true)
      setLoading(false)
    }
    const onPause = () => setPlaying(false)
    const onWaiting = () => setLoading(true)
    const onPlaying = () => {
      setPlaying(true)
      setLoading(false)
    }
    const onEnded = () => {
      setPlaying(false)
      const { queue: list } = stateRef.current
      if (!list.length) return
      if (!settingsRef.current.autoplayNext) {
        setPosition(0)
        return
      }
      handlersRef.current.next(true)
    }
    const onError = () => {
      if (!audio.src) return
      setLoading(false)
      setPlaying(false)
      const track = activeTrackRef.current
      setError({
        message:
          'This recording could not be played. The stream may be unavailable, blocked by the host, or in a format this browser cannot decode.',
        track,
      })
    }
    const onLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0)
    }

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('durationchange', onDuration)
    audio.addEventListener('loadedmetadata', onLoadedMetadata)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('waiting', onWaiting)
    audio.addEventListener('playing', onPlaying)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)

    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('durationchange', onDuration)
      audio.removeEventListener('loadedmetadata', onLoadedMetadata)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('waiting', onWaiting)
      audio.removeEventListener('playing', onPlaying)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
    }
  }, [audio])

  useEffect(() => {
    audio.volume = volume
    audio.muted = muted
  }, [audio, volume, muted])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    try {
      session.setActionHandler('play', () => {
        audio.play().catch(() => {})
      })
      session.setActionHandler('pause', () => audio.pause())
      session.setActionHandler('nexttrack', () => handlersRef.current.next(false))
      session.setActionHandler('previoustrack', () => handlersRef.current.previous())
      session.setActionHandler('seekto', (details) => {
        if (details && typeof details.seekTime === 'number') audio.currentTime = details.seekTime
      })
    } catch {
      /* unsupported actions are ignored */
    }
    return () => {
      try {
        session.setActionHandler('play', null)
        session.setActionHandler('pause', null)
        session.setActionHandler('nexttrack', null)
        session.setActionHandler('previoustrack', null)
        session.setActionHandler('seekto', null)
      } catch {
        /* ignore */
      }
    }
  }, [audio])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    try {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
    } catch {
      /* ignore */
    }
  }, [playing])

  const value = useMemo(
    () => ({
      queue,
      index,
      currentTrack,
      playing,
      loading,
      error,
      position,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      queueOpen,
      sourceLabel,
      setQueueOpen,
      playQueue,
      playTrack,
      playAt,
      togglePlay,
      pause,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      enqueue,
      playNext,
      removeFromQueue,
      clearQueue,
      jumpTo,
      retry,
      isCurrent: (id) => currentTrack?.id === id,
    }),
    [
      queue,
      index,
      currentTrack,
      playing,
      loading,
      error,
      position,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      queueOpen,
      sourceLabel,
      playQueue,
      playTrack,
      playAt,
      togglePlay,
      pause,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      enqueue,
      playNext,
      removeFromQueue,
      clearQueue,
      jumpTo,
      retry,
    ]
  )

  return <PlaybackContext.Provider value={value}>{children}</PlaybackContext.Provider>
}

export function usePlayback() {
  const context = useContext(PlaybackContext)
  if (!context) throw new Error('usePlayback must be used inside PlaybackProvider')
  return context
}
