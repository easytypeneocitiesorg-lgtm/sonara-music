import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ListMusic, Trash2, X, GripVertical } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/api';
import { CoverArt, EmptyState } from './ui';

export default function QueuePanel() {
  const { queue, index, isPlaying, removeFromQueue, moveInQueue, clearQueue, playFromQueue } = usePlayer();
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);

  const upcoming = Math.max(0, queue.length - index - 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <div className="queue-head">
        <div className="queue-head__title">
          {queue.length ? `${upcoming} up next · ${queue.length} total` : 'Queue'}
        </div>
        {queue.length ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={clearQueue}>
            <Trash2 size={12} /> Clear
          </button>
        ) : null}
      </div>

      {!queue.length ? (
        <EmptyState icon={ListMusic} title="Your queue is empty" message="Add tracks from anywhere in SONORA and they will line up here." />
      ) : (
        <div className="queue-list np-panel__scroll" style={{ overflowY: 'auto' }}>
          {queue.map((t, i) => (
            <div
              key={t.qid || `${t.id}-${i}`}
              className={`queue-item${i === index ? ' is-current' : ''}`}
              draggable
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDrag(i); }}
              onDragOver={(e) => { e.preventDefault(); setOver(i); }}
              onDrop={(e) => { e.preventDefault(); if (drag !== null && drag !== i) moveInQueue(drag, i); setDrag(null); setOver(null); }}
              onClick={() => playFromQueue(t.qid)}
            >
              <span className="queue-item__index">
                {i === index ? (isPlaying ? '▮▮' : '▶') : String(i + 1).padStart(2, '0')}
              </span>
              <span className="queue-item__art"><CoverArt src={t.coverUrl} alt="" fallbackSize={12} /></span>
              <span style={{ minWidth: 0 }}>
                <span className="queue-item__title" style={{ display: 'block', color: i === index ? 'var(--text)' : undefined }}>{t.title}</span>
                <span className="queue-item__artist" style={{ display: 'block' }}>
                  <Link to={`/artist/${t.artist?.id}`} onClick={(e) => e.stopPropagation()}>{t.artist?.name}</Link>
                </span>
              </span>
              <span className="queue-item__time">{formatTime(t.duration)}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <span style={{ color: '#3a3a3a', display: 'flex' }}><GripVertical size={13} /></span>
                <button
                  type="button"
                  className="icon-btn queue-item__remove"
                  style={{ width: 22, height: 22 }}
                  onClick={(e) => { e.stopPropagation(); removeFromQueue(t.qid); }}
                  aria-label={`Remove ${t.title} from queue`}
                >
                  <X size={13} />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
