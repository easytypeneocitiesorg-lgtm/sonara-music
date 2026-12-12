import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic2, Plus, FileText } from 'lucide-react';
import { api } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import Modal from './Modal';
import { EmptyState } from './ui';

export default function Lyrics() {
  const { currentTrack, position, seek } = usePlayer();
  const { user } = useAuth();
  const { toast } = useUI();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [lrc, setLrc] = useState('');
  const [saving, setSaving] = useState(false);
  const activeRef = useRef(null);

  const load = () => {
    if (!currentTrack) { setData(null); return; }
    setLoading(true);
    api.lyrics(currentTrack.id)
      .then((d) => setData(d.lyrics))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => { setData(null); load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [currentTrack?.id]);

  const lines = data?.lines || [];
  const activeIndex = useMemo(() => {
    if (!data?.synced || !lines.length) return -1;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= position + 0.2) idx = i; else break;
    }
    return idx;
  }, [data, lines, position]);

  useEffect(() => {
    if (activeIndex >= 0 && activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeIndex]);

  if (!currentTrack) {
    return <EmptyState icon={Mic2} title="No track selected" message="Play a song to see its lyrics here." />;
  }

  if (loading) {
    return (
      <div className="stack" style={{ gap: 12, padding: '20px 0' }}>
        <div className="skeleton" style={{ height: 16, width: '60%' }} />
        <div className="skeleton" style={{ height: 16, width: '80%' }} />
        <div className="skeleton" style={{ height: 16, width: '45%' }} />
      </div>
    );
  }

  if (!data || !lines.length) {
    return (
      <div className="lyrics__empty">
        <span className="badge">Lyrics unavailable</span>
        <h4>No lyrics for “{currentTrack.title}”</h4>
        <p style={{ fontSize: 12.5, lineHeight: 1.65, maxWidth: 400 }}>
          SONORA displays lyrics only when they are supplied by a licensed lyrics source or by the
          artist. This track is instrumental or has no published lyrics.
        </p>
        {user && currentTrack.source === 'upload' ? (
          <button type="button" className="btn btn--outline btn--sm" onClick={() => setAddOpen(true)}>
            <Plus size={13} /> Add timestamped lyrics (.lrc)
          </button>
        ) : null}
        <AddLyricsModal
          open={addOpen} onClose={() => setAddOpen(false)} track={currentTrack}
          lrc={lrc} setLrc={setLrc} saving={saving}
          onSave={async () => {
            setSaving(true);
            try {
              const res = await api.saveLyrics(currentTrack.id, lrc);
              toast(`Lyrics saved · ${res.count} lines`, 'success');
              setAddOpen(false); setLrc(''); load();
            } catch (err) {
              toast(err.message, 'error');
            } finally { setSaving(false); }
          }}
        />
      </div>
    );
  }

  if (!data.synced) {
    return (
      <div className="lyrics lyrics--plain">
        <div className="lyrics__head">
          <div className="lyrics__source">Lyrics · {data.source || 'provided'}</div>
        </div>
        {lines.map((l, i) => <div className="lyric-line" key={i}>{l.text}</div>)}
      </div>
    );
  }

  return (
    <>
      <div className="lyrics">
        <div className="lyrics__head">
          <div className="lyrics__source">Synchronized lyrics · {data.source === 'user' ? 'added by you' : data.source}</div>
        </div>
        {lines.map((l, i) => (
          <div
            key={`${l.time}-${i}`}
            ref={i === activeIndex ? activeRef : null}
            className={`lyric-line${i === activeIndex ? ' active' : i < activeIndex ? ' past' : ''}`}
            onClick={() => seek(l.time)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter') seek(l.time); }}
          >
            {l.text}
          </div>
        ))}
      </div>
      {user && currentTrack.source === 'upload' ? (
        <button type="button" className="btn btn--ghost btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAddOpen(true)}>
          <FileText size={12} /> Replace lyrics
        </button>
      ) : null}
      <AddLyricsModal
        open={addOpen} onClose={() => setAddOpen(false)} track={currentTrack}
        lrc={lrc} setLrc={setLrc} saving={saving}
        onSave={async () => {
          setSaving(true);
          try {
            const res = await api.saveLyrics(currentTrack.id, lrc);
            toast(`Lyrics saved · ${res.count} lines`, 'success');
            setAddOpen(false); setLrc(''); load();
          } catch (err) {
            toast(err.message, 'error');
          } finally { setSaving(false); }
        }}
      />
    </>
  );
}

function AddLyricsModal({ open, onClose, track, lrc, setLrc, onSave, saving }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Add synchronized lyrics"
      subtitle={`${track?.title || ''} · LRC format with timestamps`}
      footer={(
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" onClick={onSave} disabled={saving || !lrc.trim()}>
            {saving ? 'Saving…' : 'Save lyrics'}
          </button>
        </>
      )}
    >
      <label className="field">
        <span className="field__label">LRC content</span>
        <textarea
          className="textarea"
          style={{ minHeight: 220, fontFamily: 'var(--font-mono)', fontSize: 12 }}
          value={lrc}
          onChange={(e) => setLrc(e.target.value)}
          placeholder={'[00:12.40] First line\n[00:16.20] Second line'}
        />
        <span className="field__hint">Each line needs a timestamp such as [mm:ss.xx]. Lyrics you add stay attached to your upload.</span>
      </label>
    </Modal>
  );
}
