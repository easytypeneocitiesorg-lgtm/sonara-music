import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, Settings, LogOut, User, Library } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import Menu, { useMenu } from './Menu';

export default function Topbar({ scrollRef }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { toast } = useUI();
  const [scrolled, setScrolled] = useState(false);
  const menu = useMenu();

  useEffect(() => {
    const el = scrollRef?.current;
    if (!el) return undefined;
    const onScroll = () => setScrolled(el.scrollTop > 8);
    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [scrollRef]);

  const initial = (user?.displayName || user?.username || '?').trim().charAt(0);

  return (
    <header className={`topbar${scrolled ? ' is-scrolled' : ''}`}>
      <div className="topbar__nav">
        <button type="button" className="icon-btn" onClick={() => navigate(-1)} aria-label="Go back"><ChevronLeft size={16} /></button>
        <button type="button" className="icon-btn" onClick={() => navigate(1)} aria-label="Go forward"><ChevronRight size={16} /></button>
      </div>
      <div className="topbar__spacer" />
      <div className="topbar__right">
        <button type="button" className="topbar__search-trigger" onClick={() => navigate('/search')}>
          <Search size={14} />
          <span>Search</span>
          <kbd>⌘K</kbd>
        </button>
        {user ? (
          <>
            <button type="button" className="topbar__user" onClick={menu.open} aria-label="Account menu">
              <span className="avatar avatar--lg">{initial}</span>
            </button>
            {menu.anchor ? (
              <Menu
                anchor={menu.anchor}
                onClose={menu.close}
                align="right"
                items={[
                  { heading: user.displayName },
                  { label: 'Account settings', icon: Settings, onClick: () => navigate('/settings') },
                  { label: 'Your library', icon: Library, onClick: () => navigate('/library') },
                  { separator: true },
                  { label: 'Log out', icon: LogOut, onClick: async () => { await logout(); toast('Signed out'); navigate('/'); } },
                ]}
              />
            ) : null}
          </>
        ) : (
          <Link to="/login" className="btn btn--outline btn--sm"><User size={13} /> Sign in</Link>
        )}
      </div>
    </header>
  );
}
