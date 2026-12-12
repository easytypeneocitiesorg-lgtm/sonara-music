import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Play, Shuffle, Bookmark, BookmarkCheck, ListMusic, MoreHorizontal, AlertCircle } from 'lucide-react';
import { api, formatLongTime } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { usePlayActions, isSourcePlaying, useDocumentTitle } from '../lib/play';
import TrackList from '../components/TrackList';
import MediaCard from '../components/MediaCard';
import { CoverArt, EmptyState, SectionHeader } from '../components/ui';
import Menu, { useMenu } from '../components/Menu';

export default function AlbumPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const player = usePlayer();
  const { user } = useAuth();
  const { toast, bumpLibrary } = useUI();
  const { playAlbum } = usePlayActions();
  const navigate = useNavigate();
  const menu = useMenu();

  useEffect(() => {
    setData(null);
    api.album(id)
      .then((d) => { setData(d); setSaved(!!d.album.saved); })
      .catch((e) => setError(e.message));
  }, [id]);

  const album = data?.album;
  const tracks = data?.tracks || [];
  useDocumentTitle(album?.title || 'Album');

  const isThisPlaying = player.isPlaying && player.source?.type === 'album' && String(player.source?.id) === String(id);
  const total = tracks.reduce((s, t) => s + (t.duration || 0), 0);

  const toggleSave = async () => {
    if (!user) { toast('Sign in to save albums to your library.', 'error'); return; }
    const next = !saved;
    setSaved(next);
    try {
      if (next) await api.saveAlbum(album.id); else await api.unsaveAlbum(album.id);
      bumpLibrary();
      toast(next ? 'Album saved to your library' : 'Album removed from your library');
    } catch (err) {
      setSaved(!next);
      toast(err.message, 'error');
    }
  };

  if (error) {
    return (
      <div className="page">
        <EmptyState icon={AlertCircle} title="Album unavailable" message={error} action={<Link to="/explore" className="btn btn--outline">Back to explore</Link>} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page">
        <div style={{ display: 'flex', gap: 28, padding: '22px 0 26px' }}>
          <div className="skeleton" style={{ width: 216, height: 216 }} />
          <div className="stack" style={{ flex: 1, maxWidth: 420, justifyContent: 'flex-end' }}>
            <div className="skeleton" style={{ height: 12, width: 70 }} />
            <div className="skeleton" style={{ height: 42, width: '60%' }} />
            <div className="skeleton" style={{ height: 12, width: '35%' }} />
          </div>
        </div>
      </div>
    );
  }

  const menuItems = [
    { label: 'Add album to queue', icon: ListMusic, onClick: () => { tracks.forEach((t) => player.addToQueue(t)); toast('Album added to queue'); } },
    { label: 'Go to artist', icon: MoreHorizontal, onClick: () => navigate(`/artist/${album.artist?.id}`) },
  ];

  return (
    <div className="page">
      <div className="hero">
        <div className="hero__art">
          <CoverArt src={album.coverUrl} alt={album.title} fallbackSize={40} />
        </div>
        <div className="hero__meta">
          <div className="hero__eyebrow">Album</div>
          <h1 className="hero__title">{album.title}</h1>
          <div className="hero__sub">
            <Link to={`/artist/${album.artist?.id}`} style={{ color: 'var(--text)', fontWeight: 550 }}>{album.artist?.name}</Link>
            {album.year ? <><span className="dot">·</span><span>{album.year}</span></> : null}
            <span className="dot">·</span>
            <span>{tracks.length} tracks</span>
            {total ? <><span className="dot">·</span><span>{formatLongTime(total)}</span></> : null}
          </div>
          {album.description ? <p className="hero__desc">{album.description}</p> : null}
          <div className="hero__actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => { if (isThisPlaying) player.toggle(); else player.playQueue(tracks, 0, { type: 'album', id: album.id, name: album.title }); }}
              disabled={!tracks.length}
            >
              <Play size={15} fill="currentColor" /> {isThisPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="btn btn--outline btn--lg"
              onClick={() => {
                if (!tracks.length) return;
                player.playQueue([...tracks].sort(() => Math.random() - 0.5), 0, { type: 'album', id: album.id, name: album.title });
              }}
              disabled={!tracks.length}
            >
              <Shuffle size={15} /> Shuffle
            </button>
            <button type="button" className="icon-btn icon-btn--lg" onClick={toggleSave} aria-label={saved ? 'Remove album from library' : 'Save album'} title={saved ? 'Saved' : 'Save album'} style={{ border: '1px solid var(--border)' }}>
              {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
            </button>
            <button type="button" className="icon-btn icon-btn--lg" onClick={menu.open} aria-label="Album options" style={{ border: '1px solid var(--border)' }}>
              <MoreHorizontal size={17} />
            </button>
          </div>
        </div>
      </div>

      <TrackList tracks={tracks} context={{ type: 'album', id: album.id, name: album.title }} showAlbum={false} showHeader />

      {data.more?.length ? (
        <section className="section">
          <SectionHeader title={`More by ${album.artist?.name}`} />
          <div className="card-grid">
            {data.more.map((a) => (
              <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
            ))}
          </div>
        </section>
      ) : null}

      {menu.anchor ? <Menu anchor={menu.anchor} items={menuItems} onClose={menu.close} align="right" /> : null}
    </div>
  );
}
