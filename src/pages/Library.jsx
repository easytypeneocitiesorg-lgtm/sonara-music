import { useEffect, useMemo, useState } from 'react'
import { Clock3, Disc3, Heart, ListMusic, Plus, Shuffle, Trash2, Upload, User, Play } from 'lucide-react'
import { Link, useNavigate, useRoute } from '../router'
import { EmptyState, Modal, SectionHeader } from '../components/ui'
import TrackRow from '../components/TrackRow'
import AlbumCard from '../components/AlbumCard'
import PlaylistCard from '../components/PlaylistCard'
import ArtistCard from '../components/ArtistCard'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'
import { useUI } from '../context/UIContext'
import { formatDate } from '../services/format'

const TABS = [
  { id: 'saved', label: 'Saved tracks' },
  { id: 'imported', label: 'Imported' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'recent', label: 'Recent' },
]

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function Library() {
  const { query } = useRoute()
  const navigate = useNavigate()
  const {
    likedTracks,
    imports,
    likedAlbums,
    followedArtists,
    playlists,
    recent,
    clearRecent,
    createPlaylist,
    removeImport,
  } = useLibrary()
  const { playQueue } = usePlayback()
  const { notify } = useToast()
  const { openImport } = useUI()
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')

  const initialTab = TABS.some((tab) => tab.id === query.get('tab')) ? query.get('tab') : 'saved'
  const [tab, setTab] = useState(initialTab)

  useEffect(() => {
    const requested = query.get('tab')
    if (requested && TABS.some((item) => item.id === requested)) setTab(requested)
  }, [query])

  useEffect(() => {
    if (query.get('new')) {
      setCreateOpen(true)
      navigate('/library?tab=playlists', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const selectTab = (id) => {
    setTab(id)
    navigate(`/library?tab=${id}`, { replace: true })
  }

  const recentTracks = useMemo(() => recent.map((entry) => entry.track), [recent])

  const lists = {
    saved: likedTracks,
    imported: imports,
    recent: recentTracks,
  }
  const activeList = lists[tab] || []

  const counts = {
    saved: likedTracks.length,
    imported: imports.length,
    albums: likedAlbums.length,
    artists: followedArtists.length,
    playlists: playlists.length,
    recent: recent.length,
  }

  const submitCreate = (event) => {
    event.preventDefault()
    const playlist = createPlaylist(newName || 'New playlist')
    setCreateOpen(false)
    setNewName('')
    notify(`Created ${playlist.name}`)
    navigate(`/playlist/${playlist.id}`)
  }

  return (
    <div className="page">
      <header className="page-head page-head--row">
        <div>
          <p className="eyebrow">Collection</p>
          <h1>Your Library</h1>
          <p className="page-head__lede">
            Saved tracks, imported audio and everything you have collected — stored in this browser only.
          </p>
        </div>
        <div className="page-head__actions">
          {tab === 'playlists' ? (
            <button type="button" className="button button--primary" onClick={() => setCreateOpen(true)}>
              <Plus size={15} /> New playlist
            </button>
          ) : null}
          {(tab === 'saved' || tab === 'imported' || tab === 'recent') && activeList.length ? (
            <>
              <button type="button" className="button button--primary button--sm" onClick={() => playQueue(activeList, 0, 'Your Library')}>
                <Play size={13} fill="currentColor" strokeWidth={0} /> Play all
              </button>
              <button type="button" className="button button--ghost button--sm" onClick={() => playQueue(shuffleList(activeList), 0, 'Your Library')}>
                <Shuffle size={13} /> Shuffle
              </button>
            </>
          ) : null}
          {tab === 'recent' && recent.length ? (
            <button type="button" className="button button--ghost button--sm" onClick={() => { clearRecent(); notify('Listening history cleared') }}>
              <Trash2 size={13} /> Clear history
            </button>
          ) : null}
        </div>
      </header>

      <div className="tab-bar" role="tablist" aria-label="Library sections">
        {TABS.map((item) => (
          <button
            type="button"
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            className={`tab${tab === item.id ? ' is-active' : ''}`}
            onClick={() => selectTab(item.id)}
          >
            {item.label}
            <span className="tab__count">{counts[item.id]}</span>
          </button>
        ))}
      </div>

      {(tab === 'saved' || tab === 'imported' || tab === 'recent') && activeList.length ? (
        <section className="section">
          <div className="track-table">
            <div className="track-table__head">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-table__head-right">Time</span>
              <span />
            </div>
            {activeList.map((track, index) => (
              <TrackRow
                key={`${track.id}-${tab === 'recent' ? index : ''}`}
                track={track}
                tracks={activeList}
                index={index}
                onRemove={
                  tab === 'imported'
                    ? (item) => {
                        removeImport(item.id)
                        notify('Removed imported track')
                      }
                    : undefined
                }
                removeLabel="Remove import"
              />
            ))}
          </div>
          {tab === 'recent' ? (
            <p className="fineprint">
              History keeps your last {recent.length} plays on this device and is never sent anywhere.
            </p>
          ) : null}
        </section>
      ) : null}

      {tab === 'saved' && !likedTracks.length ? (
        <EmptyState
          icon={Heart}
          title="No saved tracks yet"
          description="Tap the heart on any track, here or while browsing, and it will land in this collection."
          action={
            <Link to="/explore" className="button button--primary">
              Find something to save
            </Link>
          }
        />
      ) : null}

      {tab === 'imported' && !imports.length ? (
        <EmptyState
          icon={Upload}
          title="Bring your own music"
          description="Import MP3, WAV, OGG or FLAC files. They stay on this device and play without a connection."
          action={
            <button type="button" className="button button--primary" onClick={openImport}>
              Import music
            </button>
          }
        />
      ) : null}

      {tab === 'recent' && !recent.length ? (
        <EmptyState
          icon={Clock3}
          title="Nothing played yet"
          description="Once you start listening, your history shows up here so you can pick the thread back up."
          action={
            <Link to="/" className="button button--primary">
              Go to Home
            </Link>
          }
        />
      ) : null}

      {tab === 'albums' ? (
        likedAlbums.length ? (
          <section className="section">
            <SectionHeader title="Saved albums" subtitle={`${likedAlbums.length} ${likedAlbums.length === 1 ? 'record' : 'records'} kept for later`} />
            <div className="card-grid">
              {likedAlbums.map((album) => (
                <AlbumCard key={`${album.provider}-${album.id}`} album={album} />
              ))}
            </div>
          </section>
        ) : (
          <EmptyState
            icon={Disc3}
            title="No saved albums"
            description="Open any record and press Save. Albums you keep appear here for quick access."
            action={
              <Link to="/explore" className="button button--primary">
                Browse albums
              </Link>
            }
          />
        )
      ) : null}

      {tab === 'artists' ? (
        followedArtists.length ? (
          <section className="section">
            <SectionHeader title="Artists you follow" subtitle="Open an artist to see their recordings or unfollow" />
            <div className="card-grid card-grid--artists">
              {followedArtists.map((artist) => (
                <ArtistCard key={artist.name} artist={{ ...artist, provider: artist.provider || 'archive' }} />
              ))}
            </div>
          </section>
        ) : (
          <EmptyState
            icon={User}
            title="Not following anyone yet"
            description="Follow an artist from their page and they will be listed here."
            action={
              <Link to="/explore" className="button button--primary">
                Discover artists
              </Link>
            }
          />
        )
      ) : null}

      {tab === 'playlists' ? (
        <section className="section">
          <div className="card-grid">
            <button type="button" className="create-card" onClick={() => setCreateOpen(true)}>
              <span className="create-card__icon">
                <Plus size={20} />
              </span>
              <span className="create-card__title">New playlist</span>
              <span className="create-card__sub">Start a collection of your own</span>
            </button>
            {playlists.map((playlist) => (
              <PlaylistCard key={playlist.id} playlist={playlist} />
            ))}
          </div>
          {!playlists.length ? (
            <p className="fineprint">Playlists are stored in this browser. They do not sync between devices.</p>
          ) : null}
        </section>
      ) : null}

      {tab === 'recent' && recent.length ? (
        <p className="fineprint">Last played {formatDate(recent[0]?.playedAt)}</p>
      ) : null}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create playlist"
        size="sm"
        footer={
          <>
            <button type="button" className="button button--ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="create-playlist-form" className="button button--primary" disabled={!newName.trim()}>
              Create
            </button>
          </>
        }
      >
        <form id="create-playlist-form" onSubmit={submitCreate}>
          <label className="field">
            <span>Playlist name</span>
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Late night drive"
              maxLength={80}
              autoComplete="off"
            />
          </label>
          <p className="field-hint">
            <ListMusic size={13} /> You can rename and describe it at any time.
          </p>
        </form>
      </Modal>
    </div>
  )
}
