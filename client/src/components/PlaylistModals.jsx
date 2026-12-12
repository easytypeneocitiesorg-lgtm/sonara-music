import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, ListMusic } from 'lucide-react';
import Modal from './Modal';
import { api } from '../lib/api';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';

export function PlaylistFormModal({ open, onClose, playlist = null, onSaved }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useUI();

  useEffect(() => {
    if (open) {
      setName(playlist?.name || '');
      setDescription(playlist?.description || '');
      setError('');
    }
  }, [open, playlist]);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError('Give your playlist a name.'); return; }
    setBusy(true); setError('');
    try {
      const res = playlist
        ? await api.updatePlaylist(playlist.id, { name: name.trim(), description: description.trim() })
        : await api.createPlaylist({ name: name.trim(), description: description.trim() });
      toast(playlist ? 'Playlist updated' : 'Playlist created', 'success');
      onSaved?.(res.playlist);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={playlist ? 'Edit playlist' : 'Create playlist'}
      subtitle={playlist ? 'Update the name and description.' : 'Give it a name. You can add tracks right away.'}
      footer={(
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="playlist-form" className="btn btn--primary" disabled={busy}>
            {busy ? 'Saving…' : playlist ? 'Save changes' : 'Create playlist'}
          </button>
        </>
      )}
    >
      <form id="playlist-form" onSubmit={submit} className="stack" style={{ gap: 15 }}>
        {error ? <div className="form-error">{error}</div> : null}
        <label className="field">
          <span className="field__label">Name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Late night listening" maxLength={80} autoFocus />
        </label>
        <label className="field">
          <span className="field__label">Description <span style={{ color: 'var(--muted)', fontWeight: 400 }}>optional</span></span>
          <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A short note about this collection" maxLength={300} />
        </label>
      </form>
    </Modal>
  );
}

export function AddToPlaylistModal({ open, onClose, track }) {
  const { toast, bumpLibrary } = useUI();
  const { user } = useAuth();
  const [playlists, setPlaylists] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [created, setCreated] = useState(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    api.playlists().then((d) => setPlaylists(d.mine)).catch(() => setPlaylists([]));
  }, []);

  useEffect(() => {
    if (open) { load(); setCreated(null); setNewName(''); setCreating(false); }
  }, [open, load]);

  const add = async (playlist) => {
    setBusyId(playlist.id);
    try {
      await api.addToPlaylist(playlist.id, track.id);
      setCreated(playlist.id);
      bumpLibrary();
      toast(`Added to ${playlist.name}`, 'success');
      setTimeout(onClose, 700);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const createAndAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusyId('new');
    try {
      const res = await api.createPlaylist({ name: newName.trim() });
      await api.addToPlaylist(res.playlist.id, track.id);
      setCreated(res.playlist.id);
      bumpLibrary();
      setPlaylists((p) => [res.playlist, ...(p || [])]);
      setNewName('');
      setCreating(false);
      toast(`Added to ${res.playlist.name}`, 'success');
      setTimeout(onClose, 700);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add to playlist"
      subtitle={track ? `${track.title} · ${track.artist?.name || ''}` : ''}
    >
      {!user ? (
        <div className="stack">
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Sign in to build playlists.</p>
          <Link to="/login" className="btn btn--primary" onClick={onClose}>Sign in</Link>
        </div>
      ) : (
        <div className="stack" style={{ gap: 4 }}>
          {creating ? (
            <form onSubmit={createAndAdd} className="row" style={{ gap: 8 }}>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New playlist name" autoFocus maxLength={80} />
              <button type="submit" className="btn btn--primary btn--sm" disabled={busyId === 'new'}>Add</button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCreating(false)}>Cancel</button>
            </form>
          ) : (
            <button type="button" className="menu__item" onClick={() => setCreating(true)}>
              <Plus size={15} /> New playlist
            </button>
          )}
          <div className="menu__sep" style={{ margin: '8px 0' }} />
          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {playlists === null ? (
              <div className="stack" style={{ padding: 8 }}>
                <div className="skeleton" style={{ height: 34 }} />
                <div className="skeleton" style={{ height: 34 }} />
              </div>
            ) : playlists.length === 0 ? (
              <div style={{ padding: '18px 10px', color: 'var(--muted)', fontSize: 12.5, textAlign: 'center' }}>
                No playlists yet. Create your first one.
              </div>
            ) : playlists.map((p) => (
              <button key={p.id} type="button" className="menu__item" onClick={() => add(p)} disabled={busyId === p.id}>
                {created === p.id ? <Check size={15} /> : <ListMusic size={15} />}
                <span className="truncate">{p.name}</span>
                <span style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--muted)' }}>{p.trackCount}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
