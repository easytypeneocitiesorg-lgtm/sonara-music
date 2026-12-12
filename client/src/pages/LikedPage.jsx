import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Play, Shuffle, Music2 } from 'lucide-react';
import { api, formatLongTime } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useUI } from '../context/UIContext';
import { useDocumentTitle } from '../lib/play';
import TrackList from '../components/TrackList';
import { EmptyState } from '../components/ui';

export default function LikedPage() {
  const [songs, setSongs] = useState(null);
  const { libraryVersion } = useUI();
  const player = usePlayer();
  useDocumentTitle('Liked Songs');

  useEffect(() => {
    api.liked().then((d) => setSongs(d.songs)).catch(() => setSongs([]));
  }, [libraryVersion]);

  const total = (songs || []).reduce((sum, s) => sum + (s.duration || 0), 0);
  const isThisPlaying = player.isPlaying && player.source?.type === 'liked';

  return (
    <div className="page">
      <div className="hero">
        <div className="liked-hero-art">
          <Heart size={76} strokeWidth={0.9} fill="currentColor" />
        </div>
        <div className="hero__meta">
          <div className="hero__eyebrow">Collection</div>
          <h1 className="hero__title">Liked Songs</h1>
          <div className="hero__sub">
            <span>{songs?.length || 0} tracks</span>
            <span className="dot">·</span>
            <span>{formatLongTime(total)}</span>
            <span className="dot">·</span>
            <span>Saved to your library</span>
          </div>
          <div className="hero__actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={!songs?.length}
              onClick={() => {
                if (isThisPlaying) player.toggle();
                else player.playQueue(songs, 0, { type: 'liked', name: 'Liked Songs' });
              }}
            >
              <Play size={15} fill="currentColor" /> {isThisPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="btn btn--outline btn--lg"
              disabled={!songs?.length}
              onClick={() => {
                if (!songs?.length) return;
                const shuffled = [...songs].sort(() => Math.random() - 0.5);
                player.playQueue(shuffled, 0, { type: 'liked', name: 'Liked Songs' });
                player.toggleShuffle();
              }}
            >
              <Shuffle size={15} /> Shuffle
            </button>
          </div>
        </div>
      </div>

      {songs === null ? (
        <div className="stack" style={{ gap: 6 }}>
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 48 }} />)}
        </div>
      ) : songs.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Songs you like will live here"
          message="Tap the heart on any track to save it to this collection."
          action={<Link to="/explore" className="btn btn--primary"><Music2 size={14} /> Find music</Link>}
        />
      ) : (
        <TrackList tracks={songs} context={{ type: 'liked', name: 'Liked Songs' }} />
      )}
    </div>
  );
}
