import { Link, useRoute } from '../router'
import {
  Clock3,
  Compass,
  Heart,
  Home,
  Library,
  Plus,
  Search,
  Settings,
  Upload,
} from 'lucide-react'
import { useLibrary } from '../context/LibraryContext'
import { useUI } from '../context/UIContext'
import { Artwork } from './ui'

const NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Your Library', icon: Library },
]

const COLLECTION = [
  { to: '/liked', label: 'Liked Songs', icon: Heart },
  { to: '/recent', label: 'Recently Played', icon: Clock3 },
]

function isActive(pathname, to) {
  if (to === '/') return pathname === '/'
  return pathname === to || pathname.startsWith(`${to}/`)
}

export function Brand({ compact = false }) {
  return (
    <Link to="/" className={`brand${compact ? ' brand--compact' : ''}`} aria-label="SONORA home">
      <span className="brand__mark" aria-hidden="true">
        <i /><i /><i /><i /><i /><i />
      </span>
      {compact ? null : (
        <span className="brand__word">
          SONORA
          <small>Your Music. Your World.</small>
        </span>
      )}
    </Link>
  )
}

export default function Sidebar() {
  const { path } = useRoute()
  const { playlists } = useLibrary()
  const { openImport, sidebarOpen, setSidebarOpen } = useUI()

  const close = () => setSidebarOpen(false)

  return (
    <>
      <div
        className={`sidebar-scrim${sidebarOpen ? ' is-open' : ''}`}
        onClick={close}
        role="presentation"
        aria-hidden="true"
      />
      <aside className={`sidebar${sidebarOpen ? ' is-open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar__top">
          <Brand />
          <button type="button" className="sidebar__close" onClick={close} aria-label="Close navigation">
            ×
          </button>
        </div>

        <nav className="sidebar__nav">
          <ul>
            {NAV.map((item) => {
              const Icon = item.icon
              const active = isActive(path, item.to)
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`nav-item${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={close}
                  >
                    <Icon size={18} strokeWidth={1.7} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>

          <p className="sidebar__label">Collection</p>
          <ul>
            {COLLECTION.map((item) => {
              const Icon = item.icon
              const active = isActive(path, item.to)
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`nav-item${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={close}
                  >
                    <Icon size={18} strokeWidth={1.7} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="sidebar__label-row">
            <p className="sidebar__label">Playlists</p>
            <Link to="/library?tab=playlists&new=1" className="icon-button icon-button--subtle" aria-label="Create playlist" onClick={close}>
              <Plus size={15} />
            </Link>
          </div>

          <ul className="sidebar__playlists">
            {playlists.length ? (
              playlists.map((playlist) => {
                const active = path === `/playlist/${playlist.id}`
                return (
                  <li key={playlist.id}>
                    <Link
                      to={`/playlist/${playlist.id}`}
                      className={`nav-item nav-item--playlist${active ? ' is-active' : ''}`}
                      onClick={close}
                    >
                      <Artwork
                        src={playlist.tracks[0]?.artwork || ''}
                        title={playlist.name}
                        className="nav-item__art"
                        rounded="sm"
                      />
                      <span className="nav-item__text">
                        <span className="nav-item__title">{playlist.name}</span>
                        <span className="nav-item__meta">
                          Playlist · {playlist.tracks.length} {playlist.tracks.length === 1 ? 'track' : 'tracks'}
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })
            ) : (
              <li className="sidebar__empty">
                Playlists you create will appear here.
              </li>
            )}
          </ul>
        </nav>

        <div className="sidebar__foot">
          <button type="button" className="nav-item nav-item--button" onClick={() => { openImport(); close() }}>
            <Upload size={18} strokeWidth={1.7} />
            <span>Import music</span>
          </button>
          <Link to="/settings" className={`nav-item${isActive(path, '/settings') ? ' is-active' : ''}`} onClick={close}>
            <Settings size={18} strokeWidth={1.7} />
            <span>Settings</span>
          </Link>
          <p className="sidebar__fineprint">
            Streams openly licensed recordings from the Internet Archive. Your library stays on this device.
          </p>
        </div>
      </aside>
    </>
  )
}
