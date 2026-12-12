import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Upload, Heart, ListMusic, Disc3, Users, Music2, Clock } from 'lucide-react';
import { api, formatTime } from '../lib/api';
import { useUI } from '../context/UIContext';
import { usePlayer } from '../context/PlayerContext';
import { useDocumentTitle } from '../lib/play';
import MediaCard, { ArtistCard } from '../components/MediaCard';
import TrackList from '../components/TrackList';
import { SectionHeader, EmptyState, CardSkeletonGrid } from '../components/ui';
import { PlaylistFormModal } from '../components/PlaylistModals';
import { ConfirmDialog } from '../components/Modal';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'uploads', label: 'Uploads' },
  { id: 'recent', label: 'Recently played' },
];

export default function LibraryPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const { libraryVersion, toast } = useUI();
  const player = usePlayer();
  const navigate = useNavigate();
  useDocumentTitle('Your Library');

  const tab = params.get('tab') || 'overview';

  const load = () => {
    api.library().then(setData).catch((e) => setError(e.message));
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [libraryVersion]);

  const setTab = (id) => {
    if (id === 'overview') setParams({}, { replace: true });
    else setParams({ tab: id }, { replace: true });
  };

  const removeUpload = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.deleteUpload(deleteTarget.id);
      toast('Upload deleted', 'success');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="page">
        <EmptyState icon={Music2} title="Library unavailable" message={error} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page">
        <div className="skeleton" style={{ height: 40, width: 240, margin: '20px 0 30px' }} />
        <CardSkeletonGrid count={6} />
      </div>
    );
  }

  const stats = {
    liked: data.liked.length,
    playlists: data.playlists.length,
    albums: data.savedAlbums.length,
    artists: data.followedArtists.length,
  };

  return (
    <div className="page">
      <div className="library-hero">
        <div>
          <h1 className="page-title">Your Library</h1>
          <p className="page-sub">Everything you have saved, collected and uploaded — in one place.</p>
          <div className="library-stats">
            <div><div className="library-stat__value">{stats.liked}</div><div className="library-stat__label">Liked songs</div></div>
            <div><div className="library-stat__value">{stats.playlists}</div><div className="library-stat__label">Playlists</div></div>
            <div><div className="library-stat__value">{stats.albums}</div><div className="library-stat__label">Albums</div></div>
            <div><div className="library-stat__value">{stats.artists}</div><div className="library-stat__label">Artists</div></div>
          </div>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn btn--outline" onClick={() => setCreateOpen(true)}><Plus size={14} /> New playlist</button>
          <Link to="/upload" className="btn btn--primary"><Upload size={14} /> Upload</Link>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'playlists' ? <span className="tab__count">{data.playlists.length}</span> : null}
            {t.id === 'albums' ? <span className="tab__count">{data.savedAlbums.length}</span> : null}
            {t.id === 'artists' ? <span className="tab__count">{data.followedArtists.length}</span> : null}
            {t.id === 'uploads' ? <span className="tab__count">{data.uploads.length}</span> : null}
          </button>
        ))}
      </div>

      {(tab === 'overview' || tab === 'playlists') ? (
        <section className={tab === 'overview' ? 'section' : undefined} style={tab === 'playlists' ? { marginTop: 4 } : undefined}>
          {tab === 'overview' ? <SectionHeader title="Playlists" to="/library?tab=playlists" /> : null}
          {data.playlists.length ? (
            <div className="card-grid">
              {data.playlists.map((p) => (
                <MediaCard key={p.id} item={p} type="playlist" onPlay={async (pl) => {
                  const d = await api.playlist(pl.id);
                  player.playQueue(d.tracks, 0, { type: 'playlist', id: pl.id, name: pl.name });
                }} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ListMusic}
              title="No playlists yet"
              message="Build a playlist for a mood, a drive, or a working session."
              action={<button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}><Plus size={14} /> Create playlist</button>}
            />
          )}
        </section>
      ) : null}

      {(tab === 'overview' || tab === 'albums') ? (
        <section className={tab === 'overview' ? 'section' : undefined} style={tab === 'albums' ? { marginTop: 4 } : undefined}>
          {tab === 'overview' ? <SectionHeader title="Saved albums" to="/library?tab=albums" /> : null}
          {data.savedAlbums.length ? (
            <div className="card-grid">
              {data.savedAlbums.map((a) => (
                <MediaCard key={a.id} item={a} type="album" onPlay={async (al) => {
                  const d = await api.album(al.id);
                  player.playQueue(d.tracks, 0, { type: 'album', id: al.id, name: al.title });
                }} />
              ))}
            </div>
          ) : (
            <EmptyState icon={Disc3} title="No saved albums" message="Save an album from any release page and it will live here." />
          )}
        </section>
      ) : null}

      {(tab === 'overview' || tab === 'artists') ? (
        <section className={tab === 'overview' ? 'section' : undefined} style={tab === 'artists' ? { marginTop: 4 } : undefined}>
          {tab === 'overview' ? <SectionHeader title="Followed artists" to="/library?tab=artists" /> : null}
          {data.followedArtists.length ? (
            <div className="card-grid card-grid--artists">
              {data.followedArtists.map((a) => <ArtistCard key={a.id} artist={a} />)}
            </div>
          ) : (
            <EmptyState icon={Users} title="No followed artists" message="Follow artists to keep up with their releases." />
          )}
        </section>
      ) : null}

      {(tab === 'overview' || tab === 'recent') ? (
        <section className={tab === 'overview' ? 'section' : undefined} style={tab === 'recent' ? { marginTop: 4 } : undefined}>
          {tab === 'overview' ? <SectionHeader title="Recently played" to="/library?tab=recent" /> : null}
          {data.recent.length ? (
            <TrackList tracks={data.recent} context={{ type: 'library-recent', name: 'Recently played' }} showHeader={tab !== 'overview'} />
          ) : (
            <EmptyState icon={Clock} title="Nothing played yet" message="Tracks you listen to will show up here." />
          )}
        </section>
      ) : null}

      {tab === 'uploads' ? (
        <section style={{ marginTop: 4 }}>
          <div className="section__head">
            <div>
              <h2 className="section__title">Your uploads</h2>
              <p className="section__sub">Audio you have added to SONORA. Files stay on this server.</p>
            </div>
            <Link to="/upload" className="btn btn--outline btn--sm"><Upload size={13} /> Upload music</Link>
          </div>
          <TrackList
            tracks={data.uploads}
            context={{ type: 'uploads', name: 'Your uploads' }}
            onDelete={setDeleteTarget}
            emptyTitle="No uploads yet"
            emptyMessage="Add your own MP3, WAV or FLAC files and they will appear in your library."
            emptyAction={<Link to="/upload" className="btn btn--primary"><Upload size={14} /> Upload music</Link>}
          />
        </section>
      ) : null}

      <PlaylistFormModal open={createOpen} onClose={() => setCreateOpen(false)} onSaved={(p) => { load(); navigate(`/playlist/${p.id}`); }} />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this upload?"
        message={deleteTarget ? `“${deleteTarget.title}” and its audio file will be permanently removed. This cannot be undone.` : ''}
        confirmLabel="Delete upload"
        danger
        busy={busy}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeUpload}
      />
    </div>
  );
}
