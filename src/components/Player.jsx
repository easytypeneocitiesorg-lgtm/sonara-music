import { Link } from '../router'
import {
  AlertTriangle,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Artwork } from './ui'
import { formatTime } from '../services/format'
import { usePlayback } from '../context/PlaybackContext'
import { useLibrary } from '../context/LibraryContext'
import { useToast } from '../context/ToastContext'

export default function Player() {
  const {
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
    queue,
    queueOpen,
    setQueueOpen,
    togglePlay,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    retry,
  } = usePlayback()
  const { isLiked, toggleLike } = useLibrary()
  const { notify } = useToast()

  const track = currentTrack
  const total = duration || track?.duration || 0
  const progress = total > 0 ? Math.min(100, (position / total) * 100) : 0
  const liked = track ? isLiked(track.id) : false
  const volumeValue = muted ? 0 : volume

  const VolumeIcon = volumeValue === 0 ? VolumeX : volumeValue < 0.5 ? Volume1 : Volume2

  const trackHref = track?.albumId ? `/album/${track.provider}/${encodeURIComponent(track.albumId)}` : null

  return (
    <footer className="player" aria-label="Playback bar">
      {error ? (
        <div className="player__error" role="alert">
          <AlertTriangle size={14} />
          <span>{error.message}</span>
          <button type="button" className="player__error-action" onClick={retry}>
            <RotateCw size={12} /> Retry
          </button>
          <button type="button" className="player__error-close" onClick={() => next(true)} aria-label="Skip this track">
            Skip
          </button>
        </div>
      ) : null}

      <div className="player__inner">
        <div className="player__track">
          {track ? (
            <>
              <Artwork src={track.artwork} title={track.title} className="player__art" rounded="sm" />
              <div className="player__meta">
                {trackHref ? (
                  <Link to={trackHref} className="player__title" title={track.title}>
                    {track.title}
                  </Link>
                ) : (
                  <span className="player__title" title={track.title}>{track.title}</span>
                )}
                <span className="player__artist" title={track.artist}>{track.artist}</span>
              </div>
              <button
                type="button"
                className={`icon-button icon-button--subtle player__like${liked ? ' is-liked' : ''}`}
                aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                onClick={() => {
                  const added = toggleLike(track)
                  notify(added ? 'Added to Liked Songs' : 'Removed from Liked Songs')
                }}
              >
                <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
              </button>
            </>
          ) : (
            <div className="player__idle">
              <span className="player__idle-title">Nothing playing</span>
              <span className="player__idle-sub">Pick a track to begin</span>
            </div>
          )}
        </div>

        <div className="player__center">
          <div className="player__controls">
            <button
              type="button"
              className={`icon-button icon-button--subtle${shuffle ? ' is-on' : ''}`}
              onClick={toggleShuffle}
              aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
              aria-pressed={shuffle}
              title="Shuffle"
            >
              <Shuffle size={16} />
            </button>
            <button
              type="button"
              className="icon-button player__skip"
              onClick={previous}
              aria-label="Previous track"
              disabled={!queue.length}
            >
              <SkipBack size={17} fill="currentColor" />
            </button>
            <button
              type="button"
              className="player__play"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              disabled={!queue.length}
            >
              {loading ? (
                <Loader2 size={18} className="spin" />
              ) : playing ? (
                <Pause size={18} fill="currentColor" strokeWidth={0} />
              ) : (
                <Play size={18} fill="currentColor" strokeWidth={0} />
              )}
            </button>
            <button
              type="button"
              className="icon-button player__skip"
              onClick={() => next(false)}
              aria-label="Next track"
              disabled={!queue.length}
            >
              <SkipForward size={17} fill="currentColor" />
            </button>
            <button
              type="button"
              className={`icon-button icon-button--subtle${repeat !== 'off' ? ' is-on' : ''}`}
              onClick={cycleRepeat}
              aria-label={`Repeat ${repeat}`}
              title={`Repeat: ${repeat}`}
            >
              {repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
            </button>
          </div>

          <div className="player__seek">
            <span className="player__time">{formatTime(position)}</span>
            <input
              type="range"
              min="0"
              max={total || 0}
              step="1"
              value={Math.min(position, total || 0)}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label="Seek"
              className="range range--seek"
              style={{ '--progress': `${progress}%` }}
              disabled={!track || !total}
            />
            <span className="player__time">{formatTime(total)}</span>
          </div>
        </div>

        <div className="player__right">
          <button
            type="button"
            className={`icon-button icon-button--subtle player__queue-toggle${queueOpen ? ' is-on' : ''}`}
            onClick={() => setQueueOpen(!queueOpen)}
            aria-label={`Queue, ${queue.length} tracks`}
            aria-expanded={queueOpen}
            title="Queue"
          >
            <ListMusic size={17} />
            {queue.length ? <span className="player__queue-count">{queue.length}</span> : null}
          </button>
          <div className="player__volume">
            <button type="button" className="icon-button icon-button--subtle" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
              <VolumeIcon size={17} />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volumeValue}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label="Volume"
              className="range range--volume"
              style={{ '--progress': `${volumeValue * 100}%` }}
            />
          </div>
        </div>
      </div>
    </footer>
  )
}
