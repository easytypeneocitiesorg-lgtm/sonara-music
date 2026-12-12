import { Play, Shuffle } from 'lucide-react'
import { Link, useRoute } from '../router'
import { EmptyState, RowSkeleton } from '../components/ui'
import TrackRow from '../components/TrackRow'
import useAsync from '../hooks/useAsync'
import { MIX_BY_ID } from '../services/catalog'
import { searchTracks } from '../services/providers/archive'
import { loadSettings } from '../services/settings'
import { usePlayback } from '../context/PlaybackContext'

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function Mix() {
  const { segments } = useRoute()
  const mix = MIX_BY_ID[segments[1]]
  const { playQueue } = usePlayback()

  const result = useAsync(
    () => (mix ? searchTracks(mix.term, { limit: 12, quality: loadSettings().audioQuality }) : Promise.resolve([])),
    [mix?.id]
  )

  if (!mix) {
    return (
      <div className="page">
        <EmptyState
          title="Mix not found"
          description="This curated mix is not part of this version of SONORA."
          action={
            <Link to="/explore" className="button button--primary">
              Browse something else
            </Link>
          }
        />
      </div>
    )
  }

  const tracks = result.data || []

  return (
    <div className="page">
      <header className="detail-hero detail-hero--mix">
        <div className={`cover cover--${mix.tone} detail-hero__art detail-hero__art--cover`}>
          <span className="cover__monogram cover__monogram--lg">{mix.monogram}</span>
          <span className="cover__lines" aria-hidden="true" />
        </div>
        <div className="detail-hero__body">
          <p className="eyebrow">Curated playlist</p>
          <h1>{mix.title}</h1>
          <p className="detail-hero__desc">{mix.subtitle}</p>
          <p className="detail-hero__meta">
            {result.loading ? 'Tuning in…' : `${tracks.length} ${tracks.length === 1 ? 'recording' : 'recordings'}`} · Internet Archive
          </p>
          <div className="detail-hero__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => playQueue(tracks, 0, mix.title)}
              disabled={!tracks.length || result.loading}
            >
              <Play size={15} fill="currentColor" strokeWidth={0} /> Play mix
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={() => playQueue(shuffleList(tracks), 0, mix.title)}
              disabled={!tracks.length || result.loading}
            >
              <Shuffle size={15} /> Shuffle
            </button>
          </div>
          <p className="detail-hero__license">
            A live mix drawn from openly licensed recordings. The lineup shifts as the archive changes — nothing here
            is a fixed tracklist.
          </p>
        </div>
      </header>

      <section className="section">
        {result.loading ? <RowSkeleton count={8} /> : null}
        {result.error && !result.loading ? (
          <div className="inline-error">
            <span>{result.error}</span>
            <button type="button" className="button button--ghost button--sm" onClick={result.reload}>
              Try again
            </button>
          </div>
        ) : null}
        {!result.loading && !result.error && tracks.length ? (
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
        ) : null}
        {!result.loading && !result.error && !tracks.length ? (
          <p className="muted">This mix is quiet right now. Try again shortly or explore another genre.</p>
        ) : null}
      </section>
    </div>
  )
}
