import { User, UserCheck, Play, Shuffle } from 'lucide-react'
import { Link, useRoute } from '../router'
import { Artwork, EmptyState, RowSkeleton, CardSkeletonRow, SectionHeader } from '../components/ui'
import TrackRow from '../components/TrackRow'
import AlbumCard from '../components/AlbumCard'
import useAsync from '../hooks/useAsync'
import { loadArtist } from '../services/providers'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function Artist() {
  const { segments } = useRoute()
  const provider = segments[1] || 'archive'
  const name = decodeURIComponent(segments[2] || '')
  const artist = useAsync(() => loadArtist(provider, name), [provider, name])
  const { playQueue } = usePlayback()
  const { toggleArtist, isFollowing } = useLibrary()
  const { notify } = useToast()

  const tracks = artist.data?.tracks || []
  const albums = artist.data?.albums || []
  const artwork = albums[0]?.artwork || tracks[0]?.artwork || ''
  const following = isFollowing(name)

  if (artist.loading) {
    return (
      <div className="page">
        <header className="artist-hero">
          <div className="artist-hero__avatar" />
          <div className="artist-hero__body">
            <div className="skeleton" style={{ width: 60, height: 10, borderRadius: 6 }} />
            <div className="skeleton" style={{ width: 280, height: 34, borderRadius: 6, marginTop: 16 }} />
            <div className="skeleton" style={{ width: 150, height: 12, borderRadius: 6, marginTop: 16 }} />
          </div>
        </header>
        <RowSkeleton count={6} />
      </div>
    )
  }

  if (artist.error) {
    return (
      <div className="page">
        <EmptyState
          icon={User}
          title="This artist could not be loaded"
          description={artist.error}
          action={
            <div className="button-row">
              <button type="button" className="button button--primary" onClick={artist.reload}>
                Try again
              </button>
              <Link to="/explore" className="button button--ghost">
                Back to Explore
              </Link>
            </div>
          }
        />
      </div>
    )
  }

  return (
    <div className="page">
      <header className="artist-hero">
        <Artwork src={artwork} title={name} className="artist-hero__avatar" rounded="full" eager />
        <div className="artist-hero__body">
          <p className="eyebrow">Artist · {provider === 'jamendo' ? 'Jamendo' : 'Internet Archive'}</p>
          <h1>{name}</h1>
          <p className="artist-hero__meta">
            {tracks.length} {tracks.length === 1 ? 'recording' : 'recordings'}
            {albums.length ? ` · ${albums.length} ${albums.length === 1 ? 'album' : 'albums'}` : ''}
          </p>
          <div className="detail-hero__actions">
            <button type="button" className="button button--primary" onClick={() => playQueue(tracks, 0, name)} disabled={!tracks.length}>
              <Play size={15} fill="currentColor" strokeWidth={0} /> Play
            </button>
            <button type="button" className="button button--ghost" onClick={() => playQueue(shuffleList(tracks), 0, name)} disabled={!tracks.length}>
              <Shuffle size={15} /> Shuffle
            </button>
            <button
              type="button"
              className={`button button--ghost${following ? ' is-active' : ''}`}
              onClick={() => {
                const added = toggleArtist({ name, provider, artwork })
                notify(added ? `Following ${name}` : `Unfollowed ${name}`)
              }}
            >
              {following ? <UserCheck size={15} /> : <User size={15} />}
              {following ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </header>

      <section className="section">
        <SectionHeader title="Recordings" subtitle="Most downloaded tracks by this artist in the open collection" />
        {tracks.length ? (
          <div className="track-table">
            <div className="track-table__head">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-table__head-right">Time</span>
              <span />
            </div>
            {tracks.map((track, index) => (
              <TrackRow key={track.id} track={track} tracks={tracks} index={index} />
            ))}
          </div>
        ) : (
          <p className="muted">No streamable recordings were found for this artist.</p>
        )}
      </section>

      {albums.length ? (
        <section className="section">
          <SectionHeader title="Albums & collections" subtitle="Records credited to this artist" />
          <div className="card-grid">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
