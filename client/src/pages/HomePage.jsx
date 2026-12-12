import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Pause, AlertCircle } from 'lucide-react';
import { api, formatTime } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { usePlayActions, isSourcePlaying, useDocumentTitle } from '../lib/play';
import MediaCard, { ArtistCard } from '../components/MediaCard';
import TrackList from '../components/TrackList';
import { SectionHeader, CardSkeletonGrid, RowSkeleton, EmptyState, CoverArt } from '../components/ui';

export default function HomePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const { libraryVersion } = useUI();
  const player = usePlayer();
  const { playPlaylist, playAlbum } = usePlayActions();
  useDocumentTitle('Home');

  useEffect(() => {
    let alive = true;
    api.home()
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [user?.id, libraryVersion]);

  const hour = new Date().getHours();
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const name = user?.displayName?.split(' ')[0];

  if (error) {
    return (
      <div className="page">
        <EmptyState
          icon={AlertCircle}
          title="Home could not load"
          message={error}
          action={<button type="button" className="btn btn--outline" onClick={() => window.location.reload()}>Try again</button>}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="home-hero">
        <div>
          <div className="home-date">{dateLabel}</div>
          <h1 className="home-greeting" style={{ marginTop: 8 }}>
            {data?.greeting || (hour < 12 ? 'Good morning' : 'Good evening')}{name ? `, ${name}` : ''}
          </h1>
          <p className="home-sub">Your music, your world. Pick up where you left off or find something new.</p>
        </div>
      </div>

      <section className="section">
        <SectionHeader title="Recently played" to={user ? '/library?tab=recent' : undefined} linkLabel="History" />
        {!data ? (
          <div className="skeleton" style={{ height: 136, borderRadius: 6 }} />
        ) : (
          <div className="recent-grid">
            {data.recent.map((track) => {
              const playing = player.currentTrack?.id === track.id && player.isPlaying;
              return (
                <div
                  key={track.id}
                  className="recent-tile"
                  role="button"
                  tabIndex={0}
                  onDoubleClick={() => player.playQueue(data.recent, data.recent.indexOf(track), { type: 'recent', name: 'Recently played' })}
                  onKeyDown={(e) => { if (e.key === 'Enter') player.playQueue(data.recent, data.recent.indexOf(track), { type: 'recent', name: 'Recently played' }); }}
                >
                  <span className="recent-tile__art"><CoverArt src={track.coverUrl} alt="" fallbackSize={16} /></span>
                  <span className="recent-tile__title">
                    {track.title}
                    <span style={{ display: 'block', fontSize: 11, color: 'var(--muted)', marginTop: 2, fontWeight: 400 }}>{track.artist?.name}</span>
                  </span>
                  <button
                    type="button"
                    className="recent-tile__play"
                    aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
                    onClick={() => {
                      if (player.currentTrack?.id === track.id) player.toggle();
                      else player.playQueue(data.recent, data.recent.indexOf(track), { type: 'recent', name: 'Recently played' });
                    }}
                  >
                    {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" style={{ marginLeft: 1 }} />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="Made for you" sub="Playlists assembled around your listening" />
        {!data ? <CardSkeletonGrid count={4} /> : (
          <div className="card-grid">
            {data.madeForYou.map((p) => (
              <MediaCard
                key={p.id}
                item={p}
                type="playlist"
                onPlay={playPlaylist}
                isPlaying={isSourcePlaying(player, 'playlist', p.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="Popular releases" sub="What SONORA listeners are playing most" to="/explore" linkLabel="Explore" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid">
            {data.popularReleases.map((a) => (
              <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="New releases" to="/explore" linkLabel="All releases" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid">
            {data.newReleases.map((a) => (
              <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="Artists to follow" sub="Recommended from across the catalog" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid card-grid--artists">
            {data.artists.map((a) => <ArtistCard key={a.id} artist={a} />)}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="Suggested playlists" to="/explore" linkLabel="Browse playlists" />
        {!data ? <CardSkeletonGrid count={4} /> : (
          <div className="card-grid">
            {data.suggestedPlaylists.map((p) => (
              <MediaCard key={p.id} item={p} type="playlist" onPlay={playPlaylist} isPlaying={isSourcePlaying(player, 'playlist', p.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="New discoveries" sub="Tracks outside your usual rotation" />
        {!data ? <RowSkeleton count={5} /> : (
          <TrackList
            tracks={data.discoveries.slice(0, 6)}
            context={{ type: 'discoveries', name: 'New discoveries' }}
            showAlbum={false}
            showHeader={false}
          />
        )}
      </section>

      <div style={{ marginTop: 44, paddingTop: 20, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <span style={{ fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600 }}>SONORA · Your Music. Your World.</span>
        <Link to="/upload" className="section__link">Upload your music</Link>
      </div>
    </div>
  );
}
