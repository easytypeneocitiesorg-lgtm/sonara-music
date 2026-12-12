import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, Compass, Search, Library, Heart, Clock, Plus, Settings, LogOut, User, ListMusic,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import BrandMark from './Brand';
import Menu, { useMenu } from './Menu';
import { CoverArt } from './ui';
import { PlaylistFormModal } from './PlaylistModals';

const navItem = ({ isActive }) => `nav-item${isActive ? ' active' : ''}`;
const playlistClass = ({ isActive }) => `playlist-link${isActive ? ' active' : ''}`;

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { libraryVersion, toast } = useUI();
  const [playlists, setPlaylists] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const menu = useMenu();
  const navigate = useNavigate();
  const location = useLocation();
  const recentActive = location.pathname === '/library' && new URLSearchParams(location.search).get('tab') === 'recent';

  useEffect(() => {
    if (!user) { setPlaylists([]); return; }
    api.playlists()
      .then((d) => setPlaylists(d.mine))
      .catch(() => setPlaylists([]));
  }, [user, libraryVersion]);

  const initial = (user?.displayName || user?.username || '?').trim().charAt(0);

  return (
    <aside className="sidebar">
      <Link to="/" className="sidebar__brand" aria-label="SONORA home">
        <span className="brand-mark"><BrandMark size={22} /></span>
        <span className="brand-word">Sonora</span>
      </Link>

      <nav className="sidebar__nav" aria-label="Primary">
        <NavLink to="/" end className={navItem}><Home size={17} strokeWidth={1.8} /><span>Home</span></NavLink>
        <NavLink to="/explore" className={navItem}><Compass size={17} strokeWidth={1.8} /><span>Explore</span></NavLink>
        <NavLink to="/search" className={navItem}><Search size={17} strokeWidth={1.8} /><span>Search</span></NavLink>
        <NavLink to="/library" className={navItem}><Library size={17} strokeWidth={1.8} /><span>Your Library</span></NavLink>
      </nav>

      <div className="sidebar__divider" />

      <nav className="sidebar__nav" aria-label="Collection" style={{ paddingTop: 0 }}>
        <NavLink to="/liked" className={navItem}><Heart size={17} strokeWidth={1.8} /><span>Liked Songs</span></NavLink>
        <Link to="/library?tab=recent" className={`nav-item${recentActive ? ' active' : ''}`}><Clock size={17} strokeWidth={1.8} /><span>Recently Played</span></Link>
        <button type="button" className="nav-item" onClick={() => setCreateOpen(true)}>
          <Plus size={17} strokeWidth={1.8} /><span>Create Playlist</span>
        </button>
      </nav>

      <div className="sidebar__divider" />

      <div className="sidebar__library">
        <div className="sidebar__library-head">
          <span className="sidebar__library-title">Playlists</span>
          <button type="button" className="icon-btn" onClick={() => setCreateOpen(true)} aria-label="New playlist" title="New playlist">
            <Plus size={14} />
          </button>
        </div>
        <div className="sidebar__scroll">
          {!user ? (
            <p className="sidebar__empty">Sign in to build playlists and keep your library in sync.</p>
          ) : playlists.length === 0 ? (
            <p className="sidebar__empty">Your playlists will appear here. Create one to get started.</p>
          ) : (
            <div className="sidebar__playlists">
              {playlists.map((p) => (
                <NavLink key={p.id} to={`/playlist/${p.id}`} className={playlistClass}>
                  <span className="playlist-link__art">
                    <CoverArt src={p.coverUrl} srcs={p.coverUrls} fallbackSize={12} />
                  </span>
                  <span className="playlist-link__name">{p.name}</span>
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="sidebar__footer">
        {user ? (
          <>
            <button type="button" className="user-chip" onClick={menu.open}>
              <span className="avatar">{initial}</span>
              <span className="user-chip__meta">
                <span className="user-chip__name">{user.displayName}</span>
                <span className="user-chip__sub">Listener</span>
              </span>
            </button>
            {menu.anchor ? (
              <Menu
                anchor={menu.anchor}
                onClose={menu.close}
                align="right"
                items={[
                  { heading: user.email },
                  { label: 'Account settings', icon: Settings, onClick: () => navigate('/settings') },
                  { label: 'Your library', icon: Library, onClick: () => navigate('/library') },
                  { separator: true },
                  { label: 'Log out', icon: LogOut, onClick: async () => { await logout(); toast('Signed out'); navigate('/'); } },
                ]}
              />
            ) : null}
          </>
        ) : (
          <Link to="/login" className="user-chip" style={{ justifyContent: 'center' }}>
            <span className="avatar"><User size={14} /></span>
            <span className="user-chip__meta">
              <span className="user-chip__name">Sign in</span>
              <span className="user-chip__sub">Sync your library</span>
            </span>
          </Link>
        )}
      </div>

      <PlaylistFormModal open={createOpen} onClose={() => setCreateOpen(false)} onSaved={(p) => navigate(`/playlist/${p.id}`)} />
    </aside>
  );
}
