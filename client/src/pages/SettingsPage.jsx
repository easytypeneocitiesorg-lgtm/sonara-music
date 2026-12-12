import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User, SlidersHorizontal, Palette, Plug, HardDrive, AlertTriangle, Check, ExternalLink, LogOut,
} from 'lucide-react';
import { api, formatBytes } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { usePlayer } from '../context/PlayerContext';
import { useDocumentTitle } from '../lib/play';
import Modal from '../components/Modal';

const SECTIONS = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'playback', label: 'Playback', icon: SlidersHorizontal },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'services', label: 'Connected services', icon: Plug },
  { id: 'storage', label: 'Storage', icon: HardDrive },
  { id: 'danger', label: 'Delete account', icon: AlertTriangle },
];

const THEMES = [
  { id: 'obsidian', label: 'Obsidian', desc: 'The default near-black interface.' },
  { id: 'graphite', label: 'Graphite', desc: 'Slightly warmer charcoal greys.' },
  { id: 'porcelain', label: 'Porcelain', desc: 'A light greyscale workspace.' },
];

function Switch({ on, onChange, disabled, label }) {
  return (
    <button
      type="button"
      className={`switch${on ? ' on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      disabled={disabled}
    />
  );
}

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { toast } = useUI();
  const player = usePlayer();
  const navigate = useNavigate();
  useDocumentTitle('Settings');

  const [active, setActive] = useState('account');
  const [prefs, setPrefs] = useState(null);
  const [storage, setStorage] = useState(null);
  const [counts, setCounts] = useState(null);
  const [providers, setProviders] = useState([]);
  const [providerBusy, setProviderBusy] = useState('');

  const [profile, setProfile] = useState({ displayName: '', bio: '' });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const contentRef = useRef(null);

  useEffect(() => {
    api.preferences().then((d) => {
      setPrefs(d.preferences);
      document.documentElement.dataset.theme = d.preferences.theme;
    }).catch(() => setPrefs(null));
    api.storage().then((d) => { setStorage(d.storage); setCounts(d.counts); }).catch(() => {});
    api.providers().then((d) => setProviders(d.providers)).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) setProfile({ displayName: user.displayName || '', bio: user.bio || '' });
  }, [user]);

  const goSection = (id) => {
    setActive(id);
    const el = document.getElementById(`settings-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const savePrefs = async (patch, apply) => {
    const prev = prefs;
    const next = { ...prefs, ...patch };
    setPrefs(next);
    player.syncPrefs(next);
    if (apply) apply(next);
    try {
      const d = await api.updatePreferences(patch);
      setPrefs(d.preferences);
      player.syncPrefs(d.preferences);
      if (apply) apply(d.preferences);
    } catch (err) {
      setPrefs(prev);
      player.syncPrefs(prev);
      if (apply) apply(prev);
      toast(err.message, 'error');
    }
  };

  const applyTheme = (p) => { document.documentElement.dataset.theme = p.theme; };

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true);
    setProfileError('');
    try {
      const d = await api.auth.updateProfile({ displayName: profile.displayName.trim(), bio: profile.bio.trim() });
      setUser(d.user);
      toast('Profile updated', 'success');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pw.newPassword.length < 8) { setPwError('New password must be at least 8 characters.'); return; }
    if (pw.newPassword !== pw.confirm) { setPwError('The new passwords do not match.'); return; }
    setPwBusy(true);
    try {
      await api.auth.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password updated. Other sessions were signed out.', 'success');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  const connectProvider = async (p) => {
    setProviderBusy(p.id);
    try {
      await api.connectProvider(p.id);
      toast(`${p.name} connected`, 'success');
      setProviders((list) => list.map((x) => (x.id === p.id ? { ...x, connected: true } : x)));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setProviderBusy('');
    }
  };

  const disconnectProvider = async (p) => {
    setProviderBusy(p.id);
    try {
      await api.disconnectProvider(p.id);
      toast(`${p.name} disconnected`);
      setProviders((list) => list.map((x) => (x.id === p.id ? { ...x, connected: false } : x)));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setProviderBusy('');
    }
  };

  const deleteAccount = async () => {
    setDeleteError('');
    if (!deletePassword) { setDeleteError('Enter your password to confirm.'); return; }
    setDeleteBusy(true);
    try {
      await api.deleteAccount(deletePassword);
      setUser(null);
      toast('Your account was deleted', 'success');
      navigate('/');
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const usedPct = storage ? Math.min(100, (storage.uploadBytes / storage.quotaBytes) * 100) : 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Manage your account, playback behaviour, appearance and connected services.</p>
        </div>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button key={s.id} type="button" className={`settings-nav__item${active === s.id ? ' active' : ''}`} onClick={() => goSection(s.id)}>
                <Icon size={14} /> {s.label}
              </button>
            );
          })}
        </nav>

        <div className="settings-content" ref={contentRef}>
          <section className="settings-section" id="settings-account">
            <h2 className="settings-section__title">Account</h2>
            <p className="settings-section__desc">Your profile is visible on playlists you share within this server. Email addresses are never shown publicly.</p>
            <form className="settings-block" onSubmit={saveProfile}>
              {profileError ? <div className="form-error">{profileError}</div> : null}
              <div className="form-grid">
                <label className="field">
                  <span className="field__label">Display name</span>
                  <input className="input" value={profile.displayName} onChange={(e) => setProfile({ ...profile, displayName: e.target.value })} maxLength={60} required minLength={2} />
                </label>
                <label className="field">
                  <span className="field__label">Email</span>
                  <input className="input" value={user?.email || ''} disabled />
                </label>
              </div>
              <label className="field">
                <span className="field__label">Bio</span>
                <textarea className="textarea" rows={3} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} maxLength={300} placeholder="A line about your listening taste." />
              </label>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={profileBusy}>{profileBusy ? 'Saving…' : 'Save profile'}</button>
              </div>
            </form>

            <div className="settings-block" style={{ marginTop: 30, paddingTop: 24, borderTop: '1px solid var(--border)' }}>
              <div>
                <div className="setting-row__title">Password</div>
                <div className="setting-row__desc">Changing your password signs out every other session. Your current session stays active.</div>
              </div>
              <form onSubmit={changePassword} className="stack" style={{ gap: 14 }}>
                {pwError ? <div className="form-error">{pwError}</div> : null}
                <div className="form-grid">
                  <label className="field">
                    <span className="field__label">Current password</span>
                    <input className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required />
                  </label>
                  <span />
                  <label className="field">
                    <span className="field__label">New password</span>
                    <input className="input" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} minLength={8} required />
                  </label>
                  <label className="field">
                    <span className="field__label">Confirm new password</span>
                    <input className="input" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} minLength={8} required />
                  </label>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn btn--outline" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update password'}</button>
                </div>
              </form>
            </div>

            <div className="settings-block" style={{ marginTop: 26 }}>
              <div className="setting-row">
                <div className="setting-row__main">
                  <div className="setting-row__title">Sign out</div>
                  <div className="setting-row__desc">End this session on this device. Your library stays intact.</div>
                </div>
                <div className="setting-row__control">
                  <button type="button" className="btn btn--outline btn--sm" onClick={async () => { await logout(); navigate('/'); }}>
                    <LogOut size={13} /> Sign out
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="settings-section" id="settings-playback">
            <h2 className="settings-section__title">Playback</h2>
            <p className="settings-section__desc">Control how SONORA plays music. Preferences are stored on your account and applied on every device you sign in to.</p>
            {!prefs ? (
              <div className="skeleton" style={{ height: 120, marginTop: 20 }} />
            ) : (
              <div className="settings-block">
                <div className="setting-row">
                  <div className="setting-row__main">
                    <div className="setting-row__title">Autoplay</div>
                    <div className="setting-row__desc">When the queue ends, keep playing tracks related to the last song instead of stopping.</div>
                  </div>
                  <div className="setting-row__control">
                    <Switch on={prefs.autoplay} onChange={(v) => savePrefs({ autoplay: v })} label="Autoplay" />
                  </div>
                </div>

                <div className="setting-row">
                  <div className="setting-row__main">
                    <div className="setting-row__title">Crossfade</div>
                    <div className="setting-row__desc">Fade the opening seconds of each new track. SONORA fades in at the start of a track rather than overlapping two tracks.</div>
                  </div>
                  <div className="setting-row__control">
                    <select
                      className="select"
                      value={prefs.crossfadeSecs}
                      disabled={!prefs.crossfade}
                      onChange={(e) => savePrefs({ crossfadeSecs: Number(e.target.value) })}
                    >
                      {[1, 2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{n} s</option>)}
                    </select>
                    <Switch on={prefs.crossfade} onChange={(v) => savePrefs({ crossfade: v })} label="Crossfade" />
                  </div>
                </div>

                <div className="setting-row">
                  <div className="setting-row__main">
                    <div className="setting-row__title">Default volume</div>
                    <div className="setting-row__desc">Applied the next time you open SONORA. The player keeps your last volume within a session.</div>
                  </div>
                  <div className="setting-row__control">
                    <input
                      type="range"
                      className="range"
                      min="0"
                      max="100"
                      value={prefs.defaultVolume}
                      onChange={(e) => setPrefs({ ...prefs, defaultVolume: Number(e.target.value) })}
                      onMouseUp={(e) => savePrefs({ defaultVolume: Number(e.target.value) })}
                      onTouchEnd={(e) => savePrefs({ defaultVolume: Number(e.currentTarget.value) })}
                      onKeyUp={(e) => savePrefs({ defaultVolume: Number(e.currentTarget.value) })}
                      style={{ width: 130, '--fill': `${prefs.defaultVolume}%` }}
                      aria-label="Default volume"
                    />
                    <span className="value-label">{prefs.defaultVolume}%</span>
                  </div>
                </div>

                <div className="setting-row">
                  <div className="setting-row__main">
                    <div className="setting-row__title">Audio quality</div>
                    <div className="setting-row__desc">A preference for lossless-capable sources. Uploaded files always stream at their original quality.</div>
                  </div>
                  <div className="setting-row__control">
                    <select className="select" value={prefs.audioQuality} onChange={(e) => savePrefs({ audioQuality: e.target.value })}>
                      <option value="standard">Standard</option>
                      <option value="high">High</option>
                      <option value="lossless">Lossless</option>
                    </select>
                  </div>
                </div>

                <div className="setting-row">
                  <div className="setting-row__main">
                    <div className="setting-row__title">Show visualizer</div>
                    <div className="setting-row__desc">Display the live audio visualizer in the now playing panel.</div>
                  </div>
                  <div className="setting-row__control">
                    <Switch on={prefs.showVisualizer} onChange={(v) => savePrefs({ showVisualizer: v })} label="Show visualizer" />
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="settings-section" id="settings-appearance">
            <h2 className="settings-section__title">Appearance</h2>
            <p className="settings-section__desc">SONORA is built on a greyscale palette. These themes adjust surface depth without introducing colour.</p>
            {prefs ? (
              <div className="settings-block">
                <div className="theme-options">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`theme-option${prefs.theme === t.id ? ' active' : ''}`}
                      onClick={() => savePrefs({ theme: t.id }, applyTheme)}
                    >
                      <span className={`theme-swatch theme-swatch--${t.id}`} />
                      <span className="theme-option__text">
                        <span className="theme-option__name">{t.label}{prefs.theme === t.id ? <Check size={12} /> : null}</span>
                        <span className="theme-option__desc">{t.desc}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="settings-section" id="settings-services">
            <h2 className="settings-section__title">Connected services</h2>
            <p className="settings-section__desc">
              Streaming integrations use each provider&apos;s official API. SONORA never downloads, rips or bypasses DRM. Where credentials are missing, the integration is shown as unavailable rather than faked.
            </p>
            <div style={{ marginTop: 18 }}>
              {providers.length === 0 ? (
                <div className="skeleton" style={{ height: 72 }} />
              ) : providers.map((p) => (
                <div className="provider-row" key={p.id}>
                  <div style={{ minWidth: 0 }}>
                    <div className="provider-row__name">
                      <span className={`provider-dot${p.configured ? ' on' : ''}`} />
                      {p.name}
                      {!p.configured ? <span className="badge">Needs credentials</span> : null}
                      {p.connected ? <span className="badge">Connected</span> : null}
                    </div>
                    <div className="provider-row__desc">{p.note}</div>
                    {!p.configured && p.missing?.length ? (
                      <div className="provider-row__desc" style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>
                        Missing: {p.missing.join(', ')}
                      </div>
                    ) : null}
                    {p.playback === 'preview' ? <div className="provider-row__desc" style={{ fontSize: 10.5 }}>Preview playback only.</div> : null}
                  </div>
                  <div className="setting-row__control">
                    <a href={p.docs} target="_blank" rel="noreferrer noopener" className="icon-btn" aria-label={`${p.name} documentation`}><ExternalLink size={14} /></a>
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      disabled={!p.configured || providerBusy === p.id}
                      onClick={() => (p.connected ? disconnectProvider(p) : connectProvider(p))}
                      title={p.configured ? undefined : 'Add the provider credentials to the server environment first'}
                    >
                      {providerBusy === p.id ? 'Working…' : p.connected ? 'Disconnect' : 'Connect'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="settings-section" id="settings-storage">
            <h2 className="settings-section__title">Storage</h2>
            <p className="settings-section__desc">Uploads and library data live on this SONORA server. Your upload quota covers audio you have added.</p>
            {!storage ? (
              <div className="skeleton" style={{ height: 90, marginTop: 18 }} />
            ) : (
              <div className="settings-block">
                <div>
                  <div className="row-between" style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    <span>{formatBytes(storage.uploadBytes)} of {formatBytes(storage.quotaBytes)} used</span>
                    <span className="value-label">{usedPct.toFixed(1)}%</span>
                  </div>
                  <div className="meter"><div className="meter__fill" style={{ width: `${Math.max(usedPct, 0.6)}%` }} /></div>
                </div>
                <div className="storage-stats">
                  <div><div className="storage-stat__value">{storage.uploadCount}</div><div className="storage-stat__label">Uploaded tracks</div></div>
                  <div><div className="storage-stat__value">{formatBytes(storage.libraryBytes)}</div><div className="storage-stat__label">Catalog audio</div></div>
                  <div><div className="storage-stat__value">{formatBytes(storage.databaseBytes)}</div><div className="storage-stat__label">Database</div></div>
                  <div><div className="storage-stat__value">{counts?.playlists ?? 0}</div><div className="storage-stat__label">Playlists</div></div>
                  <div><div className="storage-stat__value">{counts?.likedSongs ?? 0}</div><div className="storage-stat__label">Liked songs</div></div>
                </div>
              </div>
            )}
          </section>

          <section className="settings-section" id="settings-danger">
            <h2 className="settings-section__title">Delete account</h2>
            <p className="settings-section__desc">Permanently remove your account, playlists, likes, history and uploaded audio from this server. This cannot be undone.</p>
            <div className="settings-block">
              <div className="setting-row">
                <div className="setting-row__main">
                  <div className="setting-row__title">Delete my account</div>
                  <div className="setting-row__desc">You will be asked to confirm with your password.</div>
                </div>
                <div className="setting-row__control">
                  <button type="button" className="btn btn--danger btn--sm" onClick={() => { setDeletePassword(''); setDeleteError(''); setDeleteOpen(true); }}>
                    Delete account
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        subtitle="Every playlist, like, follow and uploaded file will be removed. This action is permanent."
        footer={(
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setDeleteOpen(false)}>Cancel</button>
            <button type="button" className="btn btn--danger" onClick={deleteAccount} disabled={deleteBusy}>
              {deleteBusy ? 'Deleting…' : 'Delete account'}
            </button>
          </>
        )}
      >
        <div className="stack" style={{ gap: 14 }}>
          {deleteError ? <div className="form-error">{deleteError}</div> : null}
          <label className="field">
            <span className="field__label">Confirm with your password</span>
            <input className="input" type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoFocus />
          </label>
        </div>
      </Modal>
    </div>
  );
}
