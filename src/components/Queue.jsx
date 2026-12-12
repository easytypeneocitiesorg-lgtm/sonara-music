import { ListMusic, Trash2, X } from 'lucide-react'
import { Artwork } from './ui'
import { formatTime } from '../services/format'
import { usePlayback } from '../context/PlaybackContext'

export default function Queue() {
  const {
    queue,
    index,
    queueOpen,
    setQueueOpen,
    jumpTo,
    removeFromQueue,
    clearQueue,
    sourceLabel,
    currentTrack,
  } = usePlayback()

  if (!queueOpen) return null

  return (
    <>
      <div className="queue-scrim" onClick={() => setQueueOpen(false)} role="presentation" aria-hidden="true" />
      <aside className="queue" aria-label="Playback queue">
        <header className="queue__head">
          <div>
            <h2>Queue</h2>
            <p>{sourceLabel ? `Playing from ${sourceLabel}` : `${queue.length} ${queue.length === 1 ? 'track' : 'tracks'}`}</p>
          </div>
          <div className="queue__actions">
            {queue.length ? (
              <button type="button" className="button button--ghost button--sm" onClick={clearQueue}>
                Clear
              </button>
            ) : null}
            <button type="button" className="icon-button" onClick={() => setQueueOpen(false)} aria-label="Close queue">
              <X size={17} />
            </button>
          </div>
        </header>

        {queue.length ? (
          <div className="queue__list">
            {currentTrack ? (
              <>
                <p className="queue__label">Now playing</p>
                <div className="queue__item is-current">
                  <Artwork src={currentTrack.artwork} title={currentTrack.title} className="queue__art" rounded="sm" />
                  <div className="queue__text">
                    <span className="queue__title" title={currentTrack.title}>{currentTrack.title}</span>
                    <span className="queue__artist" title={currentTrack.artist}>{currentTrack.artist}</span>
                  </div>
                  <span className="queue__duration">{formatTime(currentTrack.duration)}</span>
                </div>
              </>
            ) : null}

            <p className="queue__label">Next up</p>
            {queue.slice(index + 1).length ? (
              queue.slice(index + 1).map((track, offset) => {
                const targetIndex = index + 1 + offset
                return (
                  <div className="queue__item" key={`${track.id}-${targetIndex}`}>
                    <button type="button" className="queue__jump" onClick={() => jumpTo(targetIndex)} aria-label={`Play ${track.title}`}>
                      <Artwork src={track.artwork} title={track.title} className="queue__art" rounded="sm" />
                      <span className="queue__text">
                        <span className="queue__title" title={track.title}>{track.title}</span>
                        <span className="queue__artist" title={track.artist}>{track.artist}</span>
                      </span>
                    </button>
                    <span className="queue__duration">{formatTime(track.duration)}</span>
                    <button
                      type="button"
                      className="icon-button icon-button--subtle"
                      onClick={() => removeFromQueue(targetIndex)}
                      aria-label={`Remove ${track.title} from queue`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )
              })
            ) : (
              <p className="queue__empty">Nothing queued after this track.</p>
            )}

            {index > -1 && queue.slice(0, index).length ? (
              <>
                <p className="queue__label">Earlier</p>
                {queue.slice(0, index).map((track, offset) => (
                  <div className="queue__item queue__item--muted" key={`${track.id}-${offset}`}>
                    <button type="button" className="queue__jump" onClick={() => jumpTo(offset)} aria-label={`Play ${track.title}`}>
                      <Artwork src={track.artwork} title={track.title} className="queue__art" rounded="sm" />
                      <span className="queue__text">
                        <span className="queue__title" title={track.title}>{track.title}</span>
                        <span className="queue__artist" title={track.artist}>{track.artist}</span>
                      </span>
                    </button>
                    <span className="queue__duration">{formatTime(track.duration)}</span>
                  </div>
                ))}
              </>
            ) : null}
          </div>
        ) : (
          <div className="queue__blank">
            <ListMusic size={24} strokeWidth={1.4} />
            <h3>The queue is empty</h3>
            <p>Use the menu on any track to add it to the queue, or start an album.</p>
          </div>
        )}

        {queue.length ? (
          <footer className="queue__foot">
            <button type="button" className="button button--ghost button--sm" onClick={() => setQueueOpen(false)}>
              Back to browsing
            </button>
          </footer>
        ) : null}
      </aside>
    </>
  )
}
