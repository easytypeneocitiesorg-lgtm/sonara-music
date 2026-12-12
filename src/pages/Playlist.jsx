import { useEffect, useState } from 'react'
import { ListMusic, Pencil, Play, Plus, Search, Shuffle, Trash2 } from 'lucide-react'
import { Link, useNavigate, useRoute } from '../router'
import { Artwork, EmptyState, Modal } from '../components/ui'
import TrackRow from '../components/TrackRow'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'
import { formatDurationLong } from '../services/format'

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function Playlist() {
  const { segments } = useRoute()
  const navigate = useNavigate()
  const id = segments[1]
  const { playlistById, renamePlaylist, describePlaylist, deletePlaylist, removeTrackFromPlaylist } = useLibrary()
  const { playQueue } = usePlayback()
  const { notify } = useToast()

  const playlist = playlistById(decodeURIComponent(id || ''))
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    if (playlist) {
      setName(playlist.name)
      setDescription(playlist.description || '')
    }
  }, [playlist])

  if (!playlist) {
    return (
      <div className="page">
        <EmptyState
          icon={ListMusic}
          title="Playlist not found"
          description="This playlist may have been deleted, or it belongs to a different browser profile."
          action={
            <Link to="/library?tab=playlists" className="button button--primary">
              Back to your playlists
            </Link>
          }
        />
      </div>
    )
  }

  const totalSeconds = playlist.tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
  const cover = playlist.tracks[0]?.artwork || ''

  const saveDetails = (event) => {
    event.preventDefault()
    if (!name.trim()) return
    renamePlaylist(playlist.id, name)
    describePlaylist(playlist.id, description)
    setEditOpen(false)
    notify('Playlist updated')
  }

  return (
    <div className="page">
      <header className="detail-hero">
        <Artwork src={cover} title={playlist.name} className="detail-hero__art" rounded="md" eager />
        <div className="detail-hero__body">
          <p className="eyebrow">Playlist</p>
          <h1>{playlist.name}</h1>
          {playlist.description ? <p className="detail-hero__desc">{playlist.description}</p> : null}
          <p className="detail-hero__meta">
            {playlist.tracks.length} {playlist.tracks.length === 1 ? 'track' : 'tracks'}
            {playlist.tracks.length ? ` · ${formatDurationLong(totalSeconds)}` : ''} · stored on this device
          </p>
          <div className="detail-hero__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => playQueue(playlist.tracks, 0, playlist.name)}
              disabled={!playlist.tracks.length}
            >
              <Play size={15} fill="currentColor" strokeWidth={0} /> Play
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={() => playQueue(shuffleList(playlist.tracks), 0, playlist.name)}
              disabled={!playlist.tracks.length}
            >
              <Shuffle size={15} /> Shuffle
            </button>
            <button type="button" className="button button--ghost" onClick={() => setEditOpen(true)}>
              <Pencil size={15} /> Edit
            </button>
            <button type="button" className="icon-button icon-button--danger" onClick={() => setDeleteOpen(true)} aria-label="Delete playlist">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </header>

      {playlist.tracks.length ? (
        <section className="section">
          <div className="track-table">
            <div className="track-table__head">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-table__head-right">Time</span>
              <span />
            </div>
            {playlist.tracks.map((track, index) => (
              <TrackRow
                key={track.id}
                track={track}
                tracks={playlist.tracks}
                index={index}
                onRemove={(item) => {
                  removeTrackFromPlaylist(playlist.id, item.id)
                  notify('Removed from playlist')
                }}
                removeLabel="Remove from playlist"
              />
            ))}
          </div>
        </section>
      ) : (
        <EmptyState
          icon={Plus}
          title="This playlist is empty"
          description="Find a track you like and use its menu to add it here. Anything you can play can go in a playlist — including imported files."
          action={
            <div className="button-row">
              <Link to="/search" className="button button--primary">
                <Search size={15} /> Find tracks
              </Link>
              <Link to="/explore" className="button button--ghost">
                Browse the archive
              </Link>
            </div>
          }
        />
      )}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit playlist"
        size="sm"
        footer={
          <>
            <button type="button" className="button button--ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="edit-playlist" className="button button--primary" disabled={!name.trim()}>
              Save changes
            </button>
          </>
        }
      >
        <form id="edit-playlist" onSubmit={saveDetails}>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="off" />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              maxLength={200}
              placeholder="What is this collection for?"
            />
          </label>
          <p className="field-hint">Changes are saved to this browser only.</p>
        </form>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete playlist?"
        size="sm"
        footer={
          <>
            <button type="button" className="button button--ghost" onClick={() => setDeleteOpen(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="button button--danger"
              onClick={() => {
                deletePlaylist(playlist.id)
                setDeleteOpen(false)
                notify(`Deleted ${playlist.name}`)
                navigate('/library?tab=playlists')
              }}
            >
              Delete playlist
            </button>
          </>
        }
      >
        <p className="modal-copy">
          “{playlist.name}” and its {playlist.tracks.length} {playlist.tracks.length === 1 ? 'track' : 'tracks'} will be
          removed from this device. The source recordings are not affected.
        </p>
      </Modal>
    </div>
  )
}
