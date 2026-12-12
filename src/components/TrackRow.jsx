import { useEffect, useRef, useState } from 'react'
import { Link } from '../router'
import {
  Check,
  Disc3,
  Heart,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
  User,
} from 'lucide-react'
import { Artwork } from './ui'
import { formatTime } from '../services/format'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'

function useOutsideClose(ref, onClose) {
  useEffect(() => {
    const onDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onClose()
    }
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [ref, onClose])
}

export function TrackMenu({ track, onRemove, removeLabel = 'Remove from playlist', align = 'right' }) {
  const [open, setOpen] = useState(false)
  const [showPlaylists, setShowPlaylists] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const ref = useRef(null)
  const { playlists, createPlaylist, addTracksToPlaylist, toggleLike, isLiked } = useLibrary()
  const { enqueue, playNext } = usePlayback()
  const { notify } = useToast()

  useOutsideClose(ref, () => {
    setOpen(false)
    setShowPlaylists(false)
    setCreating(false)
  })

  const liked = isLiked(track.id)

  return (
    <div className="track-menu" ref={ref}>
      <button
        type="button"
        className={`icon-button icon-button--subtle${open ? ' is-active' : ''}`}
        aria-label="More options"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal size={17} />
      </button>

      {open ? (
        <div className={`menu menu--${align}`} role="menu">
          <button
            type="button"
            className="menu__item"
            role="menuitem"
            onClick={() => {
              toggleLike(track)
              notify(liked ? 'Removed from Liked Songs' : 'Added to Liked Songs')
              setOpen(false)
            }}
          >
            <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
            {liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          </button>
          <button
            type="button"
            className="menu__item"
            role="menuitem"
            onClick={() => {
              const added = enqueue(track)
              notify(added ? 'Added to queue' : 'Already in the queue', { tone: added ? 'default' : 'warn' })
              setOpen(false)
            }}
          >
            <ListEnd size={15} />
            Add to queue
          </button>
          <button
            type="button"
            className="menu__item"
            role="menuitem"
            onClick={() => {
              playNext(track)
              notify('Playing next')
              setOpen(false)
            }}
          >
            <ListPlus size={15} />
            Play next
          </button>

          <div className="menu__divider" />

          <button
            type="button"
            className="menu__item"
            role="menuitem"
            onClick={() => {
              setShowPlaylists((value) => !value)
              setCreating(false)
            }}
          >
            <Plus size={15} />
            Add to playlist
          </button>

          {showPlaylists ? (
            <div className="menu__sub">
              {playlists.length ? (
                playlists.map((playlist) => (
                  <button
                    type="button"
                    key={playlist.id}
                    className="menu__item menu__item--sub"
                    onClick={() => {
                      const added = addTracksToPlaylist(playlist.id, [track])
                      notify(added ? `Added to ${playlist.name}` : `Already in ${playlist.name}`, {
                        tone: added ? 'default' : 'warn',
                      })
                      setOpen(false)
                      setShowPlaylists(false)
                    }}
                  >
                    <span className="menu__truncate">{playlist.name}</span>
                  </button>
                ))
              ) : (
                <p className="menu__hint">No playlists yet.</p>
              )}
              {creating ? (
                <form
                  className="menu__create"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const playlist = createPlaylist(name || 'New playlist')
                    addTracksToPlaylist(playlist.id, [track])
                    notify(`Added to ${playlist.name}`)
                    setName('')
                    setCreating(false)
                    setOpen(false)
                    setShowPlaylists(false)
                  }}
                >
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Playlist name"
                    aria-label="New playlist name"
                  />
                  <button type="submit" className="icon-button icon-button--subtle" aria-label="Create playlist">
                    <Check size={15} />
                  </button>
                </form>
              ) : (
                <button type="button" className="menu__item menu__item--sub" onClick={() => setCreating(true)}>
                  <Plus size={14} />
                  New playlist…
                </button>
              )}
            </div>
          ) : null}

          {track.albumId ? (
            <>
              <div className="menu__divider" />
              <Link className="menu__item" role="menuitem" to={`/album/${track.provider}/${encodeURIComponent(track.albumId)}`}>
                <Disc3 size={15} />
                Go to album
              </Link>
            </>
          ) : null}

          {track.provider === 'archive' && track.artist ? (
            <Link className="menu__item" role="menuitem" to={`/artist/archive/${encodeURIComponent(track.artist)}`}>
              <User size={15} />
              Go to artist
            </Link>
          ) : null}

          {track.sourceUrl ? (
            <a className="menu__item" role="menuitem" href={track.sourceUrl} target="_blank" rel="noreferrer noopener">
              <Disc3 size={15} />
              View source
            </a>
          ) : null}

          {onRemove ? (
            <>
              <div className="menu__divider" />
              <button
                type="button"
                className="menu__item menu__item--danger"
                role="menuitem"
                onClick={() => {
                  onRemove(track)
                  setOpen(false)
                }}
              >
                <Trash2 size={15} />
                {removeLabel}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export default function TrackRow({
  track,
  tracks,
  index,
  showAlbum = true,
  showArtwork = true,
  showIndex = true,
  onRemove,
  removeLabel,
  compact = false,
}) {
  const { playTrack, isCurrent, playing, loading } = usePlayback()
  const { toggleLike, isLiked } = useLibrary()
  const { notify } = useToast()
  const liked = isLiked(track.id)
  const active = isCurrent(track.id)
  const isPlaying = active && playing

  const handlePlay = () => playTrack(track, tracks)

  return (
    <div
      className={`track-row${active ? ' is-active' : ''}${compact ? ' track-row--compact' : ''}${
        showAlbum ? '' : ' track-row--no-album'
      }`}
      onDoubleClick={handlePlay}
    >
      {showIndex ? (
        <div className="track-row__index">
          <span className="track-row__number">{String(index + 1).padStart(2, '0')}</span>
          <button
            type="button"
            className="track-row__play"
            onClick={handlePlay}
            aria-label={`Play ${track.title}`}
          >
            {isPlaying ? <span className="eq" aria-hidden="true"><i /><i /><i /></span> : <Play size={13} fill="currentColor" strokeWidth={0} />}
          </button>
        </div>
      ) : null}

      <div className="track-row__main">
        {showArtwork ? <Artwork src={track.artwork} title={track.title} alt="" className="track-row__art" rounded="sm" /> : null}
        <div className="track-row__text">
          <button type="button" className="track-row__title" onClick={handlePlay} title={track.title}>
            {track.title}
          </button>
          <span className="track-row__artist">{track.artist}</span>
        </div>
      </div>

      {showAlbum ? <div className="track-row__album" title={track.album}>{track.album || '—'}</div> : null}

      <div className="track-row__duration">
        {loading && active ? <span className="track-row__loading" aria-label="Loading" /> : formatTime(track.duration)}
      </div>

      <div className="track-row__actions">
        <button
          type="button"
          className={`icon-button icon-button--subtle${liked ? ' is-liked' : ''}`}
          aria-label={liked ? `Remove ${track.title} from Liked Songs` : `Save ${track.title} to Liked Songs`}
          aria-pressed={liked}
          onClick={() => {
            const added = toggleLike(track)
            notify(added ? 'Added to Liked Songs' : 'Removed from Liked Songs')
          }}
        >
          <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <TrackMenu track={track} onRemove={onRemove} removeLabel={removeLabel} />
      </div>
    </div>
  )
}
