import { Clock3, Play, Trash2 } from 'lucide-react'
import { Link } from '../router'
import { EmptyState } from '../components/ui'
import TrackRow from '../components/TrackRow'
import { useLibrary } from '../context/LibraryContext'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'
import { formatDate } from '../services/format'

export default function RecentlyPlayed() {
  const { recent, clearRecent } = useLibrary()
  const { playQueue } = usePlayback()
  const { notify } = useToast()
  const tracks = recent.map((entry) => entry.track)

  return (
    <div className="page">
      <header className="page-head page-head--row">
        <div>
          <p className="eyebrow">History</p>
          <h1>Recently Played</h1>
          <p className="page-head__lede">
            The last {recent.length || 0} tracks you listened to on this device, newest first.
          </p>
        </div>
        <div className="page-head__actions">
          {tracks.length ? (
            <>
              <button type="button" className="button button--primary button--sm" onClick={() => playQueue(tracks, 0, 'Recently Played')}>
                <Play size={13} fill="currentColor" strokeWidth={0} /> Play all
              </button>
              <button
                type="button"
                className="button button--ghost button--sm"
                onClick={() => {
                  clearRecent()
                  notify('Listening history cleared')
                }}
              >
                <Trash2 size={13} /> Clear
              </button>
            </>
          ) : null}
        </div>
      </header>

      {tracks.length ? (
        <section className="section">
          <div className="track-table">
            <div className="track-table__head">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-table__head-right">Time</span>
              <span />
            </div>
            {tracks.map((track, index) => (
              <TrackRow key={`${track.id}-${index}`} track={track} tracks={tracks} index={index} />
            ))}
          </div>
          <p className="fineprint">Latest play {formatDate(recent[0]?.playedAt)}. History is never uploaded.</p>
        </section>
      ) : (
        <EmptyState
          icon={Clock3}
          title="No listening history yet"
          description="Play something and it will appear here. History is stored locally and can be cleared at any time."
          action={
            <Link to="/" className="button button--primary">
              Back to Home
            </Link>
          }
        />
      )}
    </div>
  )
}
