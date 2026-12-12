import { Disc3, ExternalLink, Heart, Play, Shuffle } from 'lucide-react'
import { Link, useRoute } from '../router'
import { Artwork, EmptyState, Skeleton, RowSkeleton } from '../components/ui'
import TrackRow from '../components/TrackRow'
import useAsync from '../hooks/useAsync'
import { loadAlbum } from '../services/providers'
import { formatDurationLong } from '../services/format'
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

function licenseLabel(url = '') {
  if (!url) return ''
  if (url.includes('publicdomain') || url.includes('mark/1.0')) return 'Public domain'
  if (url.includes('by-nc-nd')) return 'CC BY-NC-ND'
  if (url.includes('by-nc-sa')) return 'CC BY-NC-SA'
  if (url.includes('by-nc')) return 'CC BY-NC'
  if (url.includes('by-sa')) return 'CC BY-SA'
  if (url.includes('by/')) return 'CC BY'
  return 'Open licence'
}

export default function Album() {
  const { segments } = useRoute()
  const provider = segments[1] || 'archive'
  const id = decodeURIComponent(segments[2] || '')
  const album = useAsync(() => loadAlbum(provider, id), [provider, id])
  const { playQueue } = usePlayback()
  const { toggleAlbum, isAlbumLiked } = useLibrary()
  const { notify } = useToast()

  if (album.loading) {
    return (
      <div className="page">
        <header className="detail-hero detail-hero--loading">
          <Skeleton width={220} height={220} radius={10} />
          <div className="detail-hero__body">
            <Skeleton width={90} height={10} />
            <div style={{ height: 14 }} />
            <Skeleton width="60%" height={34} />
            <div style={{ height: 12 }} />
            <Skeleton width="30%" height={12} />
          </div>
        </header>
        <RowSkeleton count={7} />
      </div>
    )
  }

  if (album.error) {
    return (
      <div className="page">
        <EmptyState
          icon={Disc3}
          title="This record could not be loaded"
          description={album.error}
          action={
            <div className="button-row">
              <button type="button" className="button button--primary" onClick={album.reload}>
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

  const data = album.data
  const totalSeconds = data.tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
  const liked = isAlbumLiked(data.id)
  const likedAlbum = {
    id: data.id,
    provider: data.provider,
    title: data.title,
    artist: data.artist,
    artwork: data.artwork,
    year: data.year,
    license: data.license,
  }

  return (
    <div className="page">
      <header className="detail-hero">
        <Artwork src={data.artwork} title={data.title} className="detail-hero__art" rounded="md" eager />
        <div className="detail-hero__body">
          <p className="eyebrow">Album · {data.provider === 'jamendo' ? 'Jamendo' : 'Internet Archive'}</p>
          <h1>{data.title}</h1>
          {data.artist ? (
            data.provider === 'archive' ? (
              <Link to={`/artist/archive/${encodeURIComponent(data.artist)}`} className="detail-hero__byline">
                {data.artist}
              </Link>
            ) : (
              <span className="detail-hero__byline">{data.artist}</span>
            )
          ) : null}
          <p className="detail-hero__meta">
            {data.year ? `${data.year} · ` : ''}
            {data.tracks.length} {data.tracks.length === 1 ? 'track' : 'tracks'} · {formatDurationLong(totalSeconds)}
          </p>
          <div className="detail-hero__actions">
            <button type="button" className="button button--primary" onClick={() => playQueue(data.tracks, 0, data.title)}>
              <Play size={15} fill="currentColor" strokeWidth={0} /> Play
            </button>
            <button type="button" className="button button--ghost" onClick={() => playQueue(shuffleList(data.tracks), 0, data.title)}>
              <Shuffle size={15} /> Shuffle
            </button>
            <button
              type="button"
              className={`button button--ghost${liked ? ' is-active' : ''}`}
              onClick={() => {
                const added = toggleAlbum(likedAlbum)
                notify(added ? 'Album saved to your library' : 'Album removed from your library')
              }}
            >
              <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
              {liked ? 'Saved' : 'Save'}
            </button>
          </div>
          <p className="detail-hero__license">
            {data.license ? (
              <a href={data.license} target="_blank" rel="noreferrer noopener" className="text-link">
                {licenseLabel(data.license)} <ExternalLink size={12} />
              </a>
            ) : (
              'Licence information unavailable'
            )}
            {data.sourceUrl ? (
              <a href={data.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-link">
                Source <ExternalLink size={12} />
              </a>
            ) : null}
          </p>
        </div>
      </header>

      {data.description ? (
        <section className="section section--tight">
          <p className="detail-note">
            {data.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420)}
            {data.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().length > 420 ? '…' : ''}
          </p>
        </section>
      ) : null}

      <section className="section">
        <div className="track-table">
          <div className="track-table__head track-table__head--no-album">
            <span>#</span>
            <span>Title</span>
            <span className="track-table__head-right">Time</span>
            <span />
          </div>
          {data.tracks.map((track, index) => (
            <TrackRow key={track.id} track={track} tracks={data.tracks} index={index} showAlbum={false} />
          ))}
        </div>
        <p className="fineprint">
          Streams are served by {data.provider === 'jamendo' ? 'Jamendo' : 'the Internet Archive'}. Availability depends
          on the source; if a track will not play, the player shows the reason.
        </p>
      </section>
    </div>
  )
}
