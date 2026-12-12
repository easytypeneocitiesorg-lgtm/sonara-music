import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Play, Shuffle, Pencil, Trash2, ListMusic, Music2, AlertCircle, MoreHorizontal } from 'lucide-react';
import { api, formatLongTime } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useUI } from '../context/UIContext';
import { useDocumentTitle } from '../lib/play';
import TrackList from '../components/TrackList';
import { CoverArt, EmptyState } from '../components/ui';
import { PlaylistFormModal } from '../components/PlaylistModals';
import { ConfirmDialog } from '../components/Modal';
import Menu, { useMenu } from '../components/Menu';

export default function PlaylistPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const player = usePlayer();
  const { toast, bumpLibrary } = useUI();
  const navigate = useNavigate();
  const menu = useMenu();

  const load = () => {
    setError('');
    api.playlist(id)
      .then(setData)
      .catch((e) => setError(e.message));
  };

  useEffect(() => { setData(null); load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  const playlist = data?.playlist;
  const tracks = data?.tracks || [];
  useDocumentTitle(playlist?.name || 'Playlist');

  const isThisPlaying = player.isPlaying && player.source?.type === 'playlist' && String(player.source?.id) === String(id);
  const totalDuration = tracks.reduce((s, t) => s + (t.duration || 0), 0);

  const play = () => {
    if (isThisPlaying) player.toggle();
    else player.playQueue(tracks, 0, { type: 'playlist', id: playlist.id, name: playlist.name });
  };

  const shufflePlay = () => {
    if (!tracks.length) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    player.playQueue(shuffled, 0, { type: 'playlist', id: playlist.id, name: playlist.name });
  };

  const reorder = async (from, to) => {
    const arr = [...tracks];
    const [item] = arr.splice(from, 1);
    arr.splice(to, 0, item);
    setData((d) => ({ ...d, tracks: arr }));
    try {
      await api.reorderPlaylist(playlist.id, arr.map((t) => t.id));
      toast('Playlist order saved');
    } catch (err) {
      toast(err.message, 'error');
      load();
    }
  };

  const removeTrack = async (track) => {
    try {
      await api.removeFromPlaylist(playlist.id, track.id);
      setData((d) => ({ ...d, tracks: d.tracks.filter((t) => t.id !== track.id), playlist: { ...d.playlist, trackCount: d.playlist.trackCount - 1 } }));
      bumpLibrary();
      toast(`Removed “${track.title}”`);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const removePlaylist = async () => {
    setBusy(true);
    try {
      await api.deletePlaylist(playlist.id);
      bumpLibrary();
      toast('Playlist deleted', 'success');
      navigate('/library?tab=playlists');
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="page">
        <EmptyState
          icon={AlertCircle}
          title="Playlist unavailable"
          message={error}
          action={<Link to="/library" className="btn btn--outline">Back to library</Link>}
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page">
        <div style={{ display: 'flex', gap: 28, padding: '22px 0 26px' }}>
          <div className="skeleton" style={{ width: 216, height: 216 }} />
          <div className="stack" style={{ flex: 1, maxWidth: 420, justifyContent: 'flex-end' }}>
            <div className="skeleton" style={{ height: 12, width: 90 }} />
            <div className="skeleton" style={{ height: 42, width: '70%' }} />
            <div className="skeleton" style={{ height: 12, width: '40%' }} />
          </div>
        </div>
      </div>
    );
  }

  const menuItems = [
    { label: 'Add entire playlist to queue', icon: ListMusic, onClick: () => { tracks.forEach((t) => player.addToQueue(t)); toast('Playlist added to queue'); } },
  ];
  if (playlist.isOwner) {
    menuItems.push({ separator: true });
    menuItems.push({ label: 'Edit playlist', icon: Pencil, onClick: () => setEditOpen(true) });
    menuItems.push({ label: 'Delete playlist', icon: Trash2, danger: true, onClick: () => setDeleteOpen(true) });
  }

  return (
    <div className="page">
      <div className="hero">
        <div className="hero__art">
          <CoverArt src={playlist.coverUrl} srcs={playlist.coverUrls} alt={playlist.name} fallbackSize={40} />
        </div>
        <div className="hero__meta">
          <div className="hero__eyebrow">{playlist.isCurated ? 'Curated playlist' : 'Playlist'}</div>
          <h1 className="hero__title">{playlist.name}</h1>
          {playlist.description ? <p className="hero__desc">{playlist.description}</p> : null}
          <div className="hero__sub" style={{ marginTop: 12 }}>
            <span>{playlist.ownerName || 'SONORA'}</span>
            <span className="dot">·</span>
            <span>{tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}</span>
            {totalDuration ? <><span className="dot">·</span><span>{formatLongTime(totalDuration)}</span></> : null}
          </div>
          <div className="hero__actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={play} disabled={!tracks.length}>
              <Play size={15} fill="currentColor" /> {isThisPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="btn btn--outline btn--lg" onClick={shufflePlay} disabled={!tracks.length}>
              <Shuffle size={15} /> Shuffle
            </button>
            <button type="button" className="icon-btn icon-btn--lg" onClick={menu.open} aria-label="Playlist options" style={{ border: '1px solid var(--border)' }}>
              <MoreHorizontal size={17} />
            </button>
          </div>
        </div>
      </div>

      <TrackList
        tracks={tracks}
        context={{ type: 'playlist', id: playlist.id, name: playlist.name }}
        onReorder={playlist.isOwner ? reorder : undefined}
        onRemove={playlist.isOwner ? removeTrack : undefined}
        emptyTitle="This playlist is empty"
        emptyMessage={playlist.isOwner ? 'Add tracks using the ••• menu on any song.' : 'Tracks will appear here once added.'}
        emptyAction={playlist.isOwner ? <Link to="/explore" className="btn btn--primary"><Music2 size={14} /> Find music</Link> : null}
      />

      {playlist.isOwner ? (
        <p className="shelf-note" style={{ marginTop: 18 }}>
          Drag rows to reorder. Changes save automatically.
        </p>
      ) : null}

      {menu.anchor ? <Menu anchor={menu.anchor} items={menuItems} onClose={menu.close} align="right" /> : null}

      <PlaylistFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        playlist={playlist}
        onSaved={(p) => { setData((d) => ({ ...d, playlist: { ...d.playlist, ...p } })); bumpLibrary(); }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete playlist?"
        message={`“${playlist.name}” will be deleted. The tracks stay in your library and in SONORA.`}
        confirmLabel="Delete playlist"
        danger
        busy={busy}
        onClose={() => setDeleteOpen(false)}
        onConfirm={removePlaylist}
      />
    </div>
  );
}
