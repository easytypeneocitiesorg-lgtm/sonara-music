import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, Music2, Trash2, Play, Pause, ShieldCheck, FileAudio, Info, Clock } from 'lucide-react';
import { api, formatBytes, formatTime } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useUI } from '../context/UIContext';
import { useDocumentTitle } from '../lib/play';
import { CoverArt, EmptyState } from '../components/ui';
import { ConfirmDialog } from '../components/Modal';

const GENRES = ['Ambient', 'Electronic', 'Modern Classical', 'Jazz', 'Soul', 'Folk', 'Rock', 'Hip Hop', 'Unsorted'];
const MOODS = ['Calm', 'Focused', 'Melancholy', 'Warm', 'Nocturnal', 'Energetic', 'Reflective'];
const AUDIO_EXT = /\.(mp3|wav|flac|ogg|m4a|aac)$/i;

export default function UploadPage() {
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [fields, setFields] = useState({ title: '', artist: '', album: '', genre: 'Unsorted', mood: '' });
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploads, setUploads] = useState(null);
  const [totalBytes, setTotalBytes] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const { toast, bumpLibrary } = useUI();
  const player = usePlayer();
  useDocumentTitle('Upload');

  const loadUploads = () => {
    api.uploads().then((d) => { setUploads(d.uploads); setTotalBytes(d.totalBytes); }).catch(() => setUploads([]));
  };

  useEffect(loadUploads, []);

  const chooseFile = (f) => {
    if (!f) return;
    if (!AUDIO_EXT.test(f.name)) {
      setError('Unsupported format. Use MP3, WAV, FLAC, OGG, M4A or AAC.');
      return;
    }
    if (f.size > 40 * 1024 * 1024) {
      setError('That file is larger than 40 MB. Try a shorter track or a lower bitrate.');
      return;
    }
    setError('');
    const nextTitle = f.name.replace(AUDIO_EXT, '');
    const previousTitle = file ? file.name.replace(AUDIO_EXT, '') : '';
    setFields((s) => ({ ...s, title: !s.title || s.title === previousTitle ? nextTitle : s.title }));
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    chooseFile(e.dataTransfer.files?.[0]);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) { setError('Choose an audio file first.'); return; }
    setUploading(true);
    setError('');
    setProgress(0);
    const fd = new FormData();
    fd.append('audio', file);
    if (fields.title.trim()) fd.append('title', fields.title.trim());
    if (fields.artist.trim()) fd.append('artist', fields.artist.trim());
    if (fields.album.trim()) fd.append('album', fields.album.trim());
    if (fields.genre) fd.append('genre', fields.genre);
    if (fields.mood) fd.append('mood', fields.mood);
    try {
      const res = await api.uploadSong(fd, setProgress);
      toast(`“${res.song.title}” uploaded`, 'success');
      setFile(null);
      setFields({ title: '', artist: '', album: '', genre: 'Unsorted', mood: '' });
      setProgress(0);
      if (inputRef.current) inputRef.current.value = '';
      loadUploads();
      bumpLibrary();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const playUpload = async (u) => {
    if (player.currentTrack?.id === u.id && player.isPlaying) { player.toggle(); return; }
    try {
      const d = await api.song(u.id);
      player.playTrack(d.song, { type: 'uploads', name: 'Your uploads' });
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const removeUpload = async () => {
    setBusy(true);
    try {
      await api.deleteUpload(deleteTarget.id);
      toast('Upload deleted', 'success');
      setDeleteTarget(null);
      loadUploads();
      bumpLibrary();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Upload music</h1>
          <p className="page-sub">Add your own audio to SONORA. Files are stored on your server and streamed with the same player as everything else.</p>
        </div>
      </div>

      <div className="upload-layout">
        <div>
          <div
            className={`dropzone${dragging ? ' is-drag' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".mp3,.wav,.flac,.ogg,.m4a,.aac,audio/*"
              hidden
              onChange={(e) => chooseFile(e.target.files?.[0])}
            />
            {file ? (
              <div className="dropzone__file">
                <FileAudio size={20} style={{ color: 'var(--text-secondary)' }} />
                <div style={{ minWidth: 0, textAlign: 'left' }}>
                  <div className="dropzone__title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</div>
                  <div className="dropzone__hint">{formatBytes(file.size)} · click to choose a different file</div>
                </div>
              </div>
            ) : (
              <>
                <UploadCloud size={26} strokeWidth={1.4} style={{ color: 'var(--text-secondary)' }} />
                <div className="stack" style={{ gap: 4 }}>
                  <div className="dropzone__title">Drop an audio file here</div>
                  <div className="dropzone__hint">or click to browse — MP3, WAV, FLAC, OGG, M4A, AAC · up to 40 MB</div>
                </div>
              </>
            )}
          </div>

          {uploading ? (
            <div style={{ marginTop: 16 }}>
              <div className="row-between" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                <span>Uploading and reading metadata…</span><span className="value-label">{progress}%</span>
              </div>
              <div className="progress-track"><div className="progress-track__fill" style={{ width: `${progress}%` }} /></div>
            </div>
          ) : null}

          <form className="upload-form" onSubmit={submit}>
            {error ? <div className="form-error">{error}</div> : null}
            <div className="form-grid">
              <label className="field">
                <span className="field__label">Title</span>
                <input className="input" value={fields.title} onChange={(e) => setFields({ ...fields, title: e.target.value })} placeholder="Leave blank to use the file name" maxLength={120} />
              </label>
              <label className="field">
                <span className="field__label">Artist</span>
                <input className="input" value={fields.artist} onChange={(e) => setFields({ ...fields, artist: e.target.value })} placeholder="Your name" maxLength={80} />
              </label>
              <label className="field">
                <span className="field__label">Album</span>
                <input className="input" value={fields.album} onChange={(e) => setFields({ ...fields, album: e.target.value })} placeholder="Singles" maxLength={120} />
              </label>
              <label className="field">
                <span className="field__label">Genre</span>
                <select className="select" value={fields.genre} onChange={(e) => setFields({ ...fields, genre: e.target.value })}>
                  {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field__label">Mood</span>
                <select className="select" value={fields.mood} onChange={(e) => setFields({ ...fields, mood: e.target.value })}>
                  <option value="">None</option>
                  {MOODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            </div>
            <p className="field__hint" style={{ marginTop: -4 }}>
              Blank fields fall back to metadata embedded in the file. Artwork embedded in the audio is used automatically; otherwise SONORA generates a cover.
            </p>
            <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
              <button type="submit" className="btn btn--primary" disabled={uploading || !file}>
                <UploadCloud size={14} /> {uploading ? 'Uploading…' : 'Upload track'}
              </button>
              {file ? (
                <button type="button" className="btn btn--ghost" onClick={() => { setFile(null); setFields({ title: '', artist: '', album: '', genre: 'Unsorted', mood: '' }); if (inputRef.current) inputRef.current.value = ''; }} disabled={uploading}>
                  Clear
                </button>
              ) : null}
            </div>
          </form>

          <section className="section" style={{ marginTop: 40 }}>
            <div className="section__head">
              <div>
                <h2 className="section__title">Your uploads</h2>
                <p className="section__sub">{uploads ? `${uploads.length} ${uploads.length === 1 ? 'track' : 'tracks'} · ${formatBytes(totalBytes)} stored` : 'Loading…'}</p>
              </div>
            </div>
            {uploads === null ? (
              <div className="stack" style={{ gap: 6 }}>{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 60 }} />)}</div>
            ) : uploads.length === 0 ? (
              <EmptyState icon={Music2} title="Nothing uploaded yet" message="Your uploaded tracks will appear here, ready to play, like and add to playlists." />
            ) : (
              <div className="upload-list">
                {uploads.map((u) => {
                  const active = player.currentTrack?.id === u.id;
                  return (
                    <div className="upload-item" key={u.id}>
                      <div className="upload-item__art"><CoverArt src={u.coverUrl} alt={u.title} /></div>
                      <div style={{ minWidth: 0 }}>
                        <div className="upload-item__title" style={active ? { color: 'var(--text)' } : undefined}>{u.title}</div>
                        <div className="upload-item__meta">
                          {u.artistName}{u.albumTitle ? ` · ${u.albumTitle}` : ''} · {formatTime(Math.round(u.duration))} · {formatBytes(u.sizeBytes)}
                        </div>
                      </div>
                      <div className="upload-item__actions">
                        <button type="button" className="icon-btn" onClick={() => playUpload(u)} aria-label={active && player.isPlaying ? 'Pause' : 'Play'}>
                          {active && player.isPlaying ? <Pause size={14} /> : <Play size={14} />}
                        </button>
                        <button type="button" className="icon-btn" onClick={() => setDeleteTarget(u)} aria-label="Delete upload">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="stack" style={{ gap: 20, paddingTop: 4 }}>
          <div className="panel">
            <div className="panel__title">Before you upload</div>
            <div className="upload-tips" style={{ marginTop: 16 }}>
              <div className="upload-tip"><ShieldCheck size={15} /><span>Only upload audio you own or have the rights to distribute. Uploads are private to your account but stored in full on this server.</span></div>
              <div className="upload-tip"><FileAudio size={15} /><span>Lossless FLAC and WAV keep the best quality. MP3 at 320 kbps is a good balance for streaming.</span></div>
              <div className="upload-tip"><Clock size={15} /><span>Tracks longer than 30 minutes are rejected. Files are checked against their real audio signature, not just the extension.</span></div>
              <div className="upload-tip"><Info size={15} /><span>Embedded artwork and tags are read on the server. You can override any field on the left before uploading.</span></div>
            </div>
          </div>
          <div className="panel">
            <div className="panel__title">Where uploads appear</div>
            <p className="panel__sub" style={{ marginBottom: 12 }}>
              Uploaded tracks behave like the rest of the catalog: they can be played, liked, added to playlists and queued.
            </p>
            <Link to="/library?tab=uploads" className="btn btn--outline btn--sm">Open library uploads</Link>
          </div>
        </aside>
      </div>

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
