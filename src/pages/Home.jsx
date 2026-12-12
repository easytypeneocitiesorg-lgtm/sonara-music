import { useState } from 'react'
import { ArrowRight, Disc3, Headphones, Loader2, Play, Upload } from 'lucide-react'
import { Link } from '../router'
import { SectionHeader, CardSkeletonRow, RowSkeleton, Skeleton } from '../components/ui'
import MixCard from '../components/MixCard'
import AlbumCard from '../components/AlbumCard'
import TrackRow from '../components/TrackRow'
import useAsync from '../hooks/useAsync'
import { MIXES } from '../services/catalog'
import { searchTracks, searchAlbums } from '../services/providers/archive'
import { loadSettings } from '../services/settings'
import { greeting, formatDate } from '../services/format'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'
import { useUI } from '../context/UIContext'

const WAVE_HEIGHTS = [18, 34, 52, 26, 68, 44, 78, 38, 58, 84, 30, 64, 48, 74, 36, 56, 88, 42, 62, 28, 50, 70, 40, 60]

function QuickTile({ track, tracks }) {
  const { playTrack, isCurrent, playing } = usePlayback()
  const active = isCurrent(track.id)
  return (
    <button type="button" className={`quick-tile${active ? ' is-active' : ''}`} onClick={() => playTrack(track, tracks)}>
      <span className="quick-tile__art">
        {track.artwork ? (
          <img src={track.artwork} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="quick-tile__fallback">{track.title.slice(0, 1)}</span>
        )}
      </span>
      <span className="quick-tile__text">
        <span className="quick-tile__title" title={track.title}>{track.title}</span>
        <span className="quick-tile__sub" title={track.artist}>{track.artist}</span>
      </span>
      <span className="quick-tile__play" aria-hidden="true">
        {active && playing ? <Headphones size={14} /> : <Play size={14} fill="currentColor" strokeWidth={0} />}
      </span>
    </button>
  )
}

function ErrorLine({ message, onRetry }) {
  return (
    <div className="inline-error">
      <span>{message}</span>
      <button type="button" className="button button--ghost button--sm" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

export default function Home() {
  const { recent, playlists, likedTracks, imports } = useLibrary()
  const { playQueue } = usePlayback()
  const { notify } = useToast()
  const { openImport } = useUI()
  const [busy, setBusy] = useState(false)

  const dailyMix = MIXES[0]

  const trending = useAsync(() => searchTracks('', { limit: 7, sort: 'downloads desc', quality: loadSettings().audioQuality }), [])
  const featured = useAsync(() => searchAlbums('jazz classics', { limit: 6 }), [])
  const fresh = useAsync(() => searchAlbums('', { limit: 6, sort: 'publicdate desc' }), [])

  const playDaily = async () => {
    if (busy) return
    setBusy(true)
    try {
      const tracks = await searchTracks(dailyMix.term, { limit: 8, quality: loadSettings().audioQuality })
      if (!tracks.length) throw new Error('The daily mix came back empty. Try again in a moment.')
      playQueue(tracks, 0, dailyMix.title)
    } catch (error) {
      notify(error.message || 'The daily mix could not be loaded.', { tone: 'warn' })
    } finally {
      setBusy(false)
    }
  }

  const recentTracks = recent.slice(0, 8).map((entry) => entry.track)

  return (
    <div className="page page--home">
      <section className="hero">
        <div className="hero__content">
          <p className="eyebrow">
            {greeting()} <span className="dot" /> {formatDate(new Date())}
          </p>
          <h1 className="hero__title">
            Good listening,
            <br />
            without the noise.
          </h1>
          <p className="hero__lede">
            SONORA streams openly licensed recordings from the Internet Archive and plays the music already on your
            machine. No account, no feed, no tracking.
          </p>
          <div className="hero__actions">
            <button type="button" className="button button--primary" onClick={playDaily} disabled={busy}>
              {busy ? <Loader2 size={16} className="spin" /> : <Play size={15} fill="currentColor" strokeWidth={0} />}
              {busy ? 'Tuning in…' : 'Play the daily mix'}
            </button>
            <button type="button" className="button button--ghost" onClick={openImport}>
              <Upload size={15} />
              Import your music
            </button>
          </div>
          <p className="hero__meta">
            <Disc3 size={13} /> {dailyMix.title} — {dailyMix.subtitle}
          </p>
        </div>

        <div className="hero__visual" aria-hidden="true">
          <div className="hero__sleeve">
            <span className="hero__sleeve-label">SONORA / 001</span>
            <div className="hero__wave">
              {WAVE_HEIGHTS.map((height, index) => (
                <i key={index} style={{ height: `${height}px` }} />
              ))}
            </div>
            <span className="hero__sleeve-caption">Open licence recordings</span>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHeader
          title="Recently played"
          subtitle={recentTracks.length ? 'Pick up where you left off' : 'Your listening history will appear here'}
          action={
            recentTracks.length ? (
              <Link to="/recent" className="text-link">
                View history <ArrowRight size={13} />
              </Link>
            ) : null
          }
        />
        {recentTracks.length ? (
          <div className="quick-grid">
            {recentTracks.map((track) => (
              <QuickTile key={track.id} track={track} tracks={recentTracks} />
            ))}
          </div>
        ) : (
          <div className="panel panel--split">
            <div>
              <h3 className="panel__title">Start with something you own</h3>
              <p className="panel__text">
                Import MP3, WAV, OGG or FLAC files and they become part of your library — playable offline, on this
                device only.
              </p>
            </div>
            <div className="panel__actions">
              <button type="button" className="button button--primary" onClick={openImport}>
                <Upload size={15} /> Import music
              </button>
              <Link to="/explore" className="button button--ghost">
                Browse the archive
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader
          title="Curated playlists"
          subtitle="Mixes built entirely from openly licensed recordings"
          action={
            <Link to="/explore" className="text-link">
              Explore all <ArrowRight size={13} />
            </Link>
          }
        />
        <div className="card-grid">
          {MIXES.slice(0, 6).map((mix) => (
            <MixCard key={mix.id} mix={mix} />
          ))}
        </div>
      </section>

      {playlists.length ? (
        <section className="section">
          <SectionHeader
            title="Your playlists"
            subtitle={`${playlists.length} ${playlists.length === 1 ? 'playlist' : 'playlists'} on this device`}
            action={
              <Link to="/library?tab=playlists" className="text-link">
                Manage <ArrowRight size={13} />
              </Link>
            }
          />
          <div className="card-grid">
            {playlists.slice(0, 6).map((playlist) => (
              <Link to={`/playlist/${playlist.id}`} className="media-card" key={playlist.id}>
                <div className="media-card__art-wrap">
                  <div className="media-card__art">
                    {playlist.tracks[0]?.artwork ? (
                      <img src={playlist.tracks[0].artwork} alt="" loading="lazy" decoding="async" className="playlist-cover-img" />
                    ) : (
                      <div className="cover cover--graphite">
                        <span className="cover__monogram">{playlist.name.slice(0, 2).toUpperCase()}</span>
                        <span className="cover__lines" />
                      </div>
                    )}
                  </div>
                </div>
                <div className="media-card__meta">
                  <span className="media-card__title" title={playlist.name}>{playlist.name}</span>
                  <span className="media-card__sub">
                    Playlist · {playlist.tracks.length} {playlist.tracks.length === 1 ? 'track' : 'tracks'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <SectionHeader
          title="Most played this week"
          subtitle="The most downloaded music in the archive's open collection"
          action={
            <Link to="/explore" className="text-link">
              More like this <ArrowRight size={13} />
            </Link>
          }
        />
        {trending.loading ? <RowSkeleton count={6} /> : null}
        {trending.error && !trending.loading ? (
          <ErrorLine message={trending.error} onRetry={trending.reload} />
        ) : null}
        {!trending.loading && !trending.error && trending.data?.length ? (
          <div className="track-table">
            <div className="track-table__head">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-table__head-right">Time</span>
              <span />
            </div>
            {trending.data.map((track, index) => (
              <TrackRow key={track.id} track={track} tracks={trending.data} index={index} />
            ))}
          </div>
        ) : null}
        {!trending.loading && !trending.error && !trending.data?.length ? (
          <p className="muted">No recordings came back from the archive just now.</p>
        ) : null}
      </section>

      <section className="section">
        <SectionHeader
          title="Featured albums"
          subtitle="Full-length records worth an evening"
          action={
            <Link to="/explore" className="text-link">
              All albums <ArrowRight size={13} />
            </Link>
          }
        />
        {featured.loading ? <CardSkeletonRow count={6} /> : null}
        {featured.error && !featured.loading ? <ErrorLine message={featured.error} onRetry={featured.reload} /> : null}
        {!featured.loading && !featured.error ? (
          <div className="card-grid">
            {(featured.data || []).map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="section">
        <SectionHeader
          title="New discoveries"
          subtitle="Recently archived recordings, straight from the source"
          action={
            <Link to="/search?q=field%20recording" className="text-link">
              Find something else <ArrowRight size={13} />
            </Link>
          }
        />
        {fresh.loading ? <CardSkeletonRow count={6} /> : null}
        {fresh.error && !fresh.loading ? <ErrorLine message={fresh.error} onRetry={fresh.reload} /> : null}
        {!fresh.loading && !fresh.error ? (
          <div className="card-grid">
            {(fresh.data || []).map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="section section--compact">
        <div className="stat-strip">
          <div className="stat">
            <span className="stat__label">In your library</span>
            <span className="stat__value">{likedTracks.length + imports.length}</span>
            <span className="stat__sub">saved and imported tracks</span>
          </div>
          <div className="stat">
            <span className="stat__label">Playlists</span>
            <span className="stat__value">{playlists.length}</span>
            <span className="stat__sub">created on this device</span>
          </div>
          <div className="stat">
            <span className="stat__label">Playback</span>
            <span className="stat__value">Lossless-ready</span>
            <span className="stat__sub">FLAC and WAV import supported</span>
          </div>
          <div className="stat">
            <span className="stat__label">Privacy</span>
            <span className="stat__value">Local only</span>
            <span className="stat__sub">no account, no analytics</span>
          </div>
        </div>
      </section>
    </div>
  )
}
