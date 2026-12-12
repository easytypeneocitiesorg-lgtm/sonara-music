import { useEffect, useState } from 'react'
import {
  Check,
  Database,
  ExternalLink,
  HardDrive,
  Info,
  Loader2,
  Music2,
  Palette,
  Play,
  Trash2,
  Upload,
} from 'lucide-react'
import { Link } from '../router'
import { Modal } from '../components/ui'
import { useSettings } from '../context/SettingsContext'
import { useLibrary } from '../context/LibraryContext'
import { useToast } from '../context/ToastContext'
import { useUI } from '../context/UIContext'
import { storageAvailable, clearAppStorage } from '../services/storage'
import { estimateUsage, clearAudio, idbUnavailableReason } from '../services/idb'
import { saveSettings, loadSettings } from '../services/settings'
import { jamendoProvider } from '../services/providers/jamendo'
import { formatBytes } from '../services/format'

const THEMES = [
  { id: 'midnight', name: 'Midnight', description: 'Deep black with soft charcoal panels' },
  { id: 'carbon', name: 'Carbon', description: 'Lighter surfaces, gentler contrast' },
  { id: 'oled', name: 'OLED Black', description: 'True black for OLED displays' },
]

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle__knob" />
    </button>
  )
}

function SettingRow({ title, description, children }) {
  return (
    <div className="setting-row">
      <div className="setting-row__text">
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="setting-row__control">{children}</div>
    </div>
  )
}

export default function Settings() {
  const { settings, update } = useSettings()
  const { likedTracks, imports, playlists, clearLibrary } = useLibrary()
  const { notify } = useToast()
  const { openImport } = useUI()

  const [clientId, setClientId] = useState(settings.jamendoClientId)
  const [test, setTest] = useState({ status: 'idle', message: '' })
  const [storage, setStorage] = useState({ usage: 0, quota: 0, loading: true })
  const [idbOk, setIdbOk] = useState(true)
  const [confirmClear, setConfirmClear] = useState(null)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    setClientId(settings.jamendoClientId)
  }, [settings.jamendoClientId])

  useEffect(() => {
    let alive = true
    estimateUsage().then((usage) => {
      if (alive) setStorage({ ...usage, loading: false })
    })
    import('../services/idb').then(({ listAudioKeys }) =>
      listAudioKeys().then(() => alive && setIdbOk(true)).catch(() => alive && setIdbOk(false))
    )
    return () => {
      alive = false
    }
  }, [])

  const saveClientId = () => {
    const trimmed = clientId.trim()
    update({ jamendoClientId: trimmed })
    saveSettings({ ...loadSettings(), jamendoClientId: trimmed })
    setTest({ status: 'idle', message: '' })
    notify(trimmed ? 'Jamendo client ID saved' : 'Jamendo client ID cleared')
  }

  const testJamendo = async () => {
    if (!settings.jamendoClientId && !clientId.trim()) {
      setTest({ status: 'error', message: 'Add a client ID first.' })
      return
    }
    setTest({ status: 'testing', message: 'Contacting Jamendo…' })
    try {
      const tracks = await jamendoProvider.searchTracks('jazz', { limit: 1 })
      setTest({
        status: 'ok',
        message: tracks.length
          ? `Connected. Jamendo returned “${tracks[0].title}” by ${tracks[0].artist}.`
          : 'Connected, but the test search returned no tracks.',
      })
    } catch (error) {
      setTest({ status: 'error', message: error.message || 'The connection test failed.' })
    }
  }

  const doClear = async () => {
    if (!confirmClear) return
    setClearing(true)
    try {
      await clearLibrary()
      if (confirmClear === 'all') {
        clearAppStorage('sonora.')
        await clearAudio()
      }
      notify(confirmClear === 'all' ? 'All local SONORA data cleared' : 'Library cleared')
      setConfirmClear(null)
      if (confirmClear === 'all') {
        setTimeout(() => window.location.reload(), 600)
      }
    } finally {
      setClearing(false)
    }
  }

  const persisted = storageAvailable()

  return (
    <div className="page page--settings">
      <header className="page-head">
        <p className="eyebrow">Preferences</p>
        <h1>Settings</h1>
        <p className="page-head__lede">
          SONORA has no account and no server. Everything below is stored in this browser and applies to this device.
        </p>
      </header>

      <section className="settings-section">
        <div className="settings-section__head">
          <Palette size={17} />
          <div>
            <h2>Appearance</h2>
            <p>Midnight is the default. Both alternates stay monochrome.</p>
          </div>
        </div>

        <div className="theme-grid" role="radiogroup" aria-label="Theme">
          {THEMES.map((theme) => (
            <button
              type="button"
              key={theme.id}
              role="radio"
              aria-checked={settings.theme === theme.id}
              className={`theme-option theme-option--${theme.id}${settings.theme === theme.id ? ' is-active' : ''}`}
              onClick={() => update({ theme: theme.id })}
            >
              <span className="theme-option__preview" aria-hidden="true">
                <span className="theme-option__side" />
                <span className="theme-option__main">
                  <span className="theme-option__bar" />
                  <span className="theme-option__bar theme-option__bar--short" />
                </span>
              </span>
              <span className="theme-option__label">
                {theme.name}
                {settings.theme === theme.id ? <Check size={14} /> : null}
              </span>
              <span className="theme-option__desc">{theme.description}</span>
            </button>
          ))}
        </div>

        <SettingRow title="Reduce motion" description="Turns off ornamental transitions and the playing indicator animation.">
          <Toggle checked={settings.reduceMotion} onChange={(value) => update({ reduceMotion: value })} label="Reduce motion" />
        </SettingRow>
      </section>

      <section className="settings-section">
        <div className="settings-section__head">
          <Play size={17} />
          <div>
            <h2>Playback</h2>
            <p>How SONORA asks for audio and what happens when a track ends.</p>
          </div>
        </div>

        <SettingRow
          title="Streaming preference"
          description="Providers that offer several encodings use this. Internet Archive and Jamendo both respect it; imported files always play at their original quality."
        >
          <select
            className="select"
            value={settings.audioQuality}
            onChange={(event) => update({ audioQuality: event.target.value })}
            aria-label="Streaming preference"
          >
            <option value="low">Data saver</option>
            <option value="standard">Standard</option>
            <option value="high">High quality</option>
          </select>
        </SettingRow>

        <SettingRow title="Continue to the next track" description="When a track finishes, advance through the queue automatically.">
          <Toggle checked={settings.autoplayNext} onChange={(value) => update({ autoplayNext: value })} label="Autoplay next track" />
        </SettingRow>

        <SettingRow title="Remember volume" description="The player restores your last volume and mute state on reload.">
          <Toggle
            checked={settings.volume > 0}
            onChange={(value) => update({ volume: value ? 0.8 : 0, muted: !value })}
            label="Remember volume"
          />
        </SettingRow>
      </section>

      <section className="settings-section">
        <div className="settings-section__head">
          <Music2 size={17} />
          <div>
            <h2>Music sources</h2>
            <p>Where SONORA looks for music. Nothing here requires a backend.</p>
          </div>
        </div>

        <div className="source-card">
          <div className="source-card__head">
            <div>
              <h3>Internet Archive</h3>
              <p>Public, openly licensed recordings streamed from archive.org. No key required.</p>
            </div>
            <span className="badge badge--on">Always on</span>
          </div>
          <p className="source-card__foot">
            Search, albums and playback use the archive's public endpoints. Every track links back to its source page
            and licence.
          </p>
        </div>

        <div className={`source-card${settings.providerJamendo ? '' : ' is-off'}`}>
          <div className="source-card__head">
            <div>
              <h3>Jamendo</h3>
              <p>Independent catalogue with Creative Commons licensing. Requires a free client ID.</p>
            </div>
            <Toggle
              checked={settings.providerJamendo}
              onChange={(value) => update({ providerJamendo: value })}
              label="Enable Jamendo"
            />
          </div>

          <div className="field-row">
            <label className="field field--inline">
              <span>Client ID</span>
              <input
                value={clientId}
                onChange={(event) => setClientId(event.target.value)}
                placeholder="Paste your Jamendo client_id"
                autoComplete="off"
                spellCheck="false"
                disabled={!settings.providerJamendo}
              />
            </label>
            <button type="button" className="button button--ghost button--sm" onClick={saveClientId} disabled={!settings.providerJamendo}>
              Save
            </button>
            <button
              type="button"
              className="button button--ghost button--sm"
              onClick={testJamendo}
              disabled={!settings.providerJamendo || test.status === 'testing'}
            >
              {test.status === 'testing' ? <Loader2 size={13} className="spin" /> : null}
              Test
            </button>
          </div>

          {test.status !== 'idle' ? (
            <p className={`source-status source-status--${test.status}`}>{test.message}</p>
          ) : null}

          <p className="source-card__foot">
            A static site cannot hide a client ID, so SONORA never ships one. Your ID is stored only in this browser and
            sent directly to Jamendo. Get one at{' '}
            <a href="https://devportal.jamendo.com" target="_blank" rel="noreferrer noopener" className="text-link">
              devportal.jamendo.com <ExternalLink size={11} />
            </a>
            .
          </p>
        </div>

        <div className="source-card">
          <div className="source-card__head">
            <div>
              <h3>This device</h3>
              <p>Your own audio files, stored locally in IndexedDB.</p>
            </div>
            <span className="badge">{imports.length} imported</span>
          </div>
          <div className="source-card__actions">
            <button type="button" className="button button--ghost button--sm" onClick={openImport}>
              <Upload size={13} /> Import files
            </button>
            <Link to="/library?tab=imported" className="button button--ghost button--sm">
              View imported
            </Link>
          </div>
          <p className="source-card__foot">
            Browsers can evict site storage when space runs low, and private windows discard it immediately. Keep your
            original files safe. There is no cloud backup.
          </p>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section__head">
          <HardDrive size={17} />
          <div>
            <h2>Storage & data</h2>
            <p>What is saved on this device, and how to remove it.</p>
          </div>
        </div>

        <div className="storage-grid">
          <div className="storage-stat">
            <span className="storage-stat__label">Saved tracks</span>
            <span className="storage-stat__value">{likedTracks.length}</span>
          </div>
          <div className="storage-stat">
            <span className="storage-stat__label">Imported files</span>
            <span className="storage-stat__value">{imports.length}</span>
          </div>
          <div className="storage-stat">
            <span className="storage-stat__label">Playlists</span>
            <span className="storage-stat__value">{playlists.length}</span>
          </div>
          <div className="storage-stat">
            <span className="storage-stat__label">Browser storage used</span>
            <span className="storage-stat__value">
              {storage.loading ? '—' : formatBytes(storage.usage)}
            </span>
          </div>
        </div>

        <div className="status-list">
          <div className="status-list__item">
            <Database size={15} />
            <span>Preferences (localStorage)</span>
            <span className={`badge ${persisted ? 'badge--on' : 'badge--warn'}`}>
              {persisted ? 'Available' : 'Blocked — session only'}
            </span>
          </div>
          <div className="status-list__item">
            <HardDrive size={15} />
            <span>Imported audio (IndexedDB)</span>
            <span className={`badge ${idbOk ? 'badge--on' : 'badge--warn'}`}>
              {idbOk ? 'Available' : 'Unavailable'}
            </span>
          </div>
        </div>

        {!persisted ? (
          <p className="settings-warning">
            This browser context blocks localStorage, so your library will reset when you close the tab. Normal browsing
            on a hosted deployment persists correctly.
          </p>
        ) : null}
        {!idbOk && idbUnavailableReason() ? <p className="settings-warning">{idbUnavailableReason()}</p> : null}

        <div className="danger-zone">
          <div>
            <h3>Clear library</h3>
            <p>Removes saved tracks, playlists, history and imported audio metadata. Preferences stay.</p>
          </div>
          <button type="button" className="button button--ghost button--sm" onClick={() => setConfirmClear('library')}>
            <Trash2 size={13} /> Clear library
          </button>
        </div>
        <div className="danger-zone">
          <div>
            <h3>Reset everything</h3>
            <p>Clears the library, imported audio and all preferences, then reloads SONORA.</p>
          </div>
          <button type="button" className="button button--danger button--sm" onClick={() => setConfirmClear('all')}>
            <Trash2 size={13} /> Reset app
          </button>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section__head">
          <Info size={17} />
          <div>
            <h2>About SONORA</h2>
            <p>Your Music. Your World.</p>
          </div>
        </div>
        <p className="about-copy">
          SONORA is a static music application: React, Vite and the HTML5 Audio API, with no server, no account and no
          tracking. It plays openly licensed recordings from the Internet Archive, optional Jamendo results, and audio
          files you import from your own machine.
        </p>
        <p className="about-copy">
          Version 1.0.0 · static build · data stays in your browser. Licence and attribution for each recording are
          available from the track's menu or album page.
        </p>
        <div className="about-links">
          <a href="https://archive.org/details/audio_music" target="_blank" rel="noreferrer noopener" className="text-link">
            Internet Archive music <ExternalLink size={12} />
          </a>
          <a href="https://www.jamendo.com" target="_blank" rel="noreferrer noopener" className="text-link">
            Jamendo <ExternalLink size={12} />
          </a>
          <Link to="/library" className="text-link">
            Your library
          </Link>
        </div>
      </section>

      <Modal
        open={Boolean(confirmClear)}
        onClose={() => (clearing ? null : setConfirmClear(null))}
        title={confirmClear === 'all' ? 'Reset SONORA?' : 'Clear your library?'}
        size="sm"
        footer={
          <>
            <button type="button" className="button button--ghost" onClick={() => setConfirmClear(null)} disabled={clearing}>
              Cancel
            </button>
            <button type="button" className="button button--danger" onClick={doClear} disabled={clearing}>
              {clearing ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
              {confirmClear === 'all' ? 'Reset everything' : 'Clear library'}
            </button>
          </>
        }
      >
        <p className="modal-copy">
          {confirmClear === 'all'
            ? 'This removes every saved track, playlist, history entry, imported audio file and preference from this browser. It cannot be undone.'
            : 'This removes saved tracks, playlists and listening history, and deletes imported audio from this browser. It cannot be undone.'}
        </p>
        <p className="modal-copy">Recordings on the Internet Archive and Jamendo are not affected.</p>
      </Modal>
    </div>
  )
}
