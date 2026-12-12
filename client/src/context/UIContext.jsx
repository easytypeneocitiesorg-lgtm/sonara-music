import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const UIContext = createContext(null);

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [nowPlaying, setNowPlaying] = useState({ open: false, tab: 'visualizer' });
  const [libraryVersion, setLibraryVersion] = useState(0);
  const idRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback((message, type = 'default', duration = 3200) => {
    const id = ++idRef.current;
    setToasts((t) => [...t.slice(-3), { id, message, type }]);
    setTimeout(() => dismissToast(id), duration);
  }, [dismissToast]);

  const openNowPlaying = useCallback((tab = 'visualizer') => setNowPlaying({ open: true, tab }), []);
  const closeNowPlaying = useCallback(() => setNowPlaying((s) => ({ ...s, open: false })), []);
  const setNowPlayingTab = useCallback((tab) => setNowPlaying((s) => ({ ...s, tab })), []);
  const bumpLibrary = useCallback(() => setLibraryVersion((v) => v + 1), []);

  const value = useMemo(() => ({
    toasts, toast, dismissToast,
    nowPlaying, openNowPlaying, closeNowPlaying, setNowPlayingTab,
    libraryVersion, bumpLibrary,
  }), [toasts, toast, dismissToast, nowPlaying, openNowPlaying, closeNowPlaying, setNowPlayingTab, libraryVersion, bumpLibrary]);

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export const useUI = () => {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside UIProvider');
  return ctx;
};
