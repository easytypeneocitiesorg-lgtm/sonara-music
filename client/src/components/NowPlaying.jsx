import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Heart } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useUI } from '../context/UIContext';
import { CoverArt, EmptyState } from './ui';
import Visualizer from './Visualizer';
import Lyrics from './Lyrics';
import QueuePanel from './QueuePanel';

export default function NowPlaying() {
  const { nowPlaying, closeNowPlaying, setNowPlayingTab } = useUI();
  const { currentTrack, queue, index, toggleLike, isPlaying } = usePlayer();

  useEffect(() => {
    if (!nowPlaying.open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeNowPlaying(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [nowPlaying.open, closeNowPlaying]);

  if (!nowPlaying.open) return null;

  const tabs = [
    { id: 'visualizer', label: 'Visualizer' },
    { id: 'lyrics', label: 'Lyrics' },
    { id: 'queue', label: 'Up Next', count: Math.max(0, queue.length - index - 1) },
  ];

  return (
    <section className="np-overlay" aria-label="Now playing">
      {currentTrack?.coverUrl ? (
        <div className="np-overlay__bg" style={{ backgroundImage: `url(${currentTrack.coverUrl})` }} />
      ) : null}

      <header className="np-header">
        <div className="np-header__label">{isPlaying ? 'Now playing' : 'Paused'}</div>
        <div className="np-header__actions">
          <button type="button" className="icon-btn" onClick={closeNowPlaying} aria-label="Close now playing"><X size={18} /></button>
        </div>
      </header>

      <div className="np-inner">
        <div className="np-art-col">
          {currentTrack ? (
            <>
              <div className="np-art">
                <CoverArt src={currentTrack.coverUrl} alt={currentTrack.title} fallbackSize={48} />
              </div>
              <div className="np-meta">
                <div className="np-meta__eyebrow">{currentTrack.album?.title || 'Single'}</div>
                <h2 className="np-meta__title">{currentTrack.title}</h2>
                <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                  <Link to={`/artist/${currentTrack.artist?.id}`} className="np-meta__artist">{currentTrack.artist?.name}</Link>
                  <button
                    type="button"
                    className={`icon-btn${currentTrack.liked ? ' is-active' : ''}`}
                    onClick={() => toggleLike(currentTrack)}
                    aria-label={currentTrack.liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                  >
                    <Heart size={17} fill={currentTrack.liked ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState title="Nothing playing" message="Pick a track from your library to start listening." />
          )}
        </div>

        <div className="np-panel">
          <div className="np-tabs">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`np-tab${nowPlaying.tab === t.id ? ' active' : ''}`}
                onClick={() => setNowPlayingTab(t.id)}
              >
                {t.label}{t.count ? <span className="np-tab__count">{t.count}</span> : null}
              </button>
            ))}
          </div>
          <div className="np-panel" style={{ minHeight: 0 }}>
            {nowPlaying.tab === 'visualizer' ? <Visualizer /> : null}
            {nowPlaying.tab === 'lyrics' ? <Lyrics /> : null}
            {nowPlaying.tab === 'queue' ? <QueuePanel /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
