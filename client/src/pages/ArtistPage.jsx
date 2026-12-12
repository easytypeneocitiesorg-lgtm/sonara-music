import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Play, UserPlus, UserCheck, BadgeCheck, AlertCircle, ListMusic, MoreHorizontal } from 'lucide-react';
import { api } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { usePlayActions, isSourcePlaying, useDocumentTitle } from '../lib/play';
import TrackList from '../components/TrackList';
import MediaCard, { ArtistCard } from '../components/MediaCard';
import { CoverArt, EmptyState, SectionHeader } from '../components/ui';
import Menu, { useMenu } from '../components/Menu';

const formatListeners = (n) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
};

export default function ArtistPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [following, setFollowing] = useState(false);
  const player = usePlayer();
  const { user } = useAuth();
  const { toast, bumpLibrary } = useUI();
  const { playAlbum } = usePlayActions();
  const menu = useMenu();

  useEffect(() => {
    setData(null);
    api.artist(id)
      .then((d) => { setData(d); setFollowing(!!d.artist.followed); })
      .catch((e) => setError(e.message));
  }, [id]);

  const artist = data?.artist;
  useDocumentTitle(artist?.name || 'Artist');

  const raw = data?.topTracks || [];
  const top = raw.slice(0, 5);
  const isThisPlaying = player.isPlaying && player.source?.type === 'artist' && String(player.source?.id) === String(id);

  const toggleFollow = async () => {
    if (!user) { toast('Sign in to follow artists.', 'error'); return; }
    const next = !following;
    setFollowing(next);
    try {
      if (next) await api.follow(artist.id); else await api.unfollow(artist.id);
      bumpLibrary();
      toast(next ? `Following ${artist.name}` : `Unfollowed ${artist.name}`);
    } catch (err) {
      setFollowing(!next);
      toast(err.message, 'error');
    }
  };

  if (error) {
    return (
      <div className="page">
        <EmptyState icon={AlertCircle} title="Artist unavailable" message={error} action={<Link to="/explore" className="btn btn--outline">Back to explore</Link>} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page">
        <div style={{ display: 'flex', gap: 28, padding: '18px 0 24px', alignItems: 'flex-end' }}>
          <div className="skeleton" style={{ width: 196, height: 196, borderRadius: '50%' }} />
          <div className="stack" style={{ flex: 1, maxWidth: 420, justifyContent: 'flex-end' }}>
            <div className="skeleton" style={{ height: 12, width: 60 }} />
            <div className="skeleton" style={{ height: 42, width: '55%' }} />
            <div className="skeleton" style={{ height: 12, width: '30%' }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="artist-hero">
        <div className="artist-hero__img">
          <CoverArt src={artist.imageUrl} alt={artist.name} fallbackSize={44} />
        </div>
        <div className="hero__meta">
          <div className="hero__eyebrow">{artist.verified ? 'Verified artist' : 'Artist'}</div>
          <h1 className="hero__title hero__title--artist" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {artist.name}
            {artist.verified ? <BadgeCheck size={22} strokeWidth={1.6} style={{ color: 'var(--text-secondary)' }} /> : null}
          </h1>
          <div className="artist-stats">
            <span><strong>{formatListeners(artist.monthlyListeners)}</strong> monthly listeners</span>
            <span>·</span>
            <span><strong>{formatListeners(artist.followers)}</strong> followers</span>
            <span>·</span>
            <span>{data.albums.length} {data.albums.length === 1 ? 'release' : 'releases'}</span>
          </div>
          {artist.bio ? <p className="hero__desc">{artist.bio}</p> : null}
          <div className="hero__actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={!raw.length}
              onClick={() => {
                if (isThisPlaying) player.toggle();
                else player.playQueue(raw, 0, { type: 'artist', id: artist.id, name: artist.name });
              }}
            >
              <Play size={15} fill="currentColor" /> {isThisPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" className={`btn btn--outline btn--lg${following ? ' is-following' : ''}`} onClick={toggleFollow}>
              {following ? <UserCheck size={15} /> : <UserPlus size={15} />} {following ? 'Following' : 'Follow'}
            </button>
            <button type="button" className="icon-btn icon-btn--lg" onClick={menu.open} aria-label="Artist options" style={{ border: '1px solid var(--border)' }}>
              <MoreHorizontal size={17} />
            </button>
          </div>
        </div>
      </div>

      <section className="section" style={{ marginTop: 10 }}>
        <SectionHeader title="Popular" sub="Most played tracks" />
        <TrackList tracks={top} context={{ type: 'artist', id: artist.id, name: artist.name }} showHeader={false} />
      </section>

      <section className="section">
        <SectionHeader title="Discography" />
        {data.albums.length ? (
          <div className="card-grid">
            {data.albums.map((a) => (
              <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
            ))}
          </div>
        ) : (
          <EmptyState title="No releases yet" message="This artist has not published any releases." />
        )}
      </section>

      {data.related?.length ? (
        <section className="section">
          <SectionHeader title="Fans also like" />
          <div className="card-grid card-grid--artists">
            {data.related.map((a) => <ArtistCard key={a.id} artist={a} />)}
          </div>
        </section>
      ) : null}

      {menu.anchor ? (
        <Menu
          anchor={menu.anchor}
          onClose={menu.close}
          align="right"
          items={[{ label: 'Add top tracks to queue', icon: ListMusic, onClick: () => { raw.forEach((t) => player.addToQueue(t)); toast('Added to queue'); } }]}
        />
      ) : null}
    </div>
  );
}
