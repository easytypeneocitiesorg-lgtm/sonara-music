import { Heart, Play, Shuffle } from 'lucide-react'
import { Link } from '../router'
import { EmptyState } from '../components/ui'
import TrackRow from '../components/TrackRow'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { formatDurationLong } from '../services/format'

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function LikedSongs() {
  const { likedTracks } = useLibrary()
  const { playQueue } = usePlayback()
  const totalSeconds = likedTracks.reduce((sum, track) => sum + (track.duration || 0), 0)

  return (
    <div className="page">
      <header className="collection-hero">
        <div className="collection-hero__mark">
          <Heart size={44} strokeWidth={1.2} />
        </div>
        <div className="collection-hero__body">
          <p className="eyebrow">Collection</p>
          <h1>Liked Songs</h1>
          <p className="collection-hero__meta">
            {likedTracks.length} {likedTracks.length === 1 ? 'track' : 'tracks'}
            {likedTracks.length ? ` · ${formatDurationLong(totalSeconds)}` : ''} · saved on this device
          </p>
          <div className="collection-hero__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => playQueue(likedTracks, 0, 'Liked Songs')}
              disabled={!likedTracks.length}
            >
              <Play size={15} fill="currentColor" strokeWidth={0} /> Play all
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={() => playQueue(shuffleList(likedTracks), 0, 'Liked Songs')}
              disabled={!likedTracks.length}
            >
              <Shuffle size={15} /> Shuffle
            </button>
          </div>
        </div>
      </header>

      {likedTracks.length ? (
        <section className="section">
          <div className="track-table">
            <div className="track-table__head">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-table__head-right">Time</span>
              <span />
            </div>
            {likedTracks.map((track, index) => (
              <TrackRow key={track.id} track={track} tracks={likedTracks} index={index} />
            ))}
          </div>
        </section>
      ) : (
        <EmptyState
          icon={Heart}
          title="Your liked songs live here"
          description="Press the heart beside any track and it is saved to this collection. Everything stays in your browser."
          action={
            <Link to="/explore" className="button button--primary">
              Start exploring
            </Link>
          }
        />
      )}
    </div>
  )
}
