import { Suspense, lazy, useEffect } from 'react'
import { useRoute } from './router'
import { useSettings } from './context/SettingsContext'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import Player from './components/Player'
import Queue from './components/Queue'
import ImportDialog from './components/ImportDialog'

const Home = lazy(() => import('./pages/Home'))
const Explore = lazy(() => import('./pages/Explore'))
const Search = lazy(() => import('./pages/Search'))
const Library = lazy(() => import('./pages/Library'))
const LikedSongs = lazy(() => import('./pages/LikedSongs'))
const RecentlyPlayed = lazy(() => import('./pages/RecentlyPlayed'))
const Playlist = lazy(() => import('./pages/Playlist'))
const Album = lazy(() => import('./pages/Album'))
const Artist = lazy(() => import('./pages/Artist'))
const Mix = lazy(() => import('./pages/Mix'))
const Settings = lazy(() => import('./pages/Settings'))
const NotFound = lazy(() => import('./pages/NotFound'))

const TITLES = {
  '': 'Home',
  explore: 'Explore',
  search: 'Search',
  library: 'Your Library',
  liked: 'Liked Songs',
  recent: 'Recently Played',
  playlist: 'Playlist',
  album: 'Album',
  artist: 'Artist',
  mix: 'Curated Playlist',
  settings: 'Settings',
}

function PageFallback() {
  return (
    <div className="page">
      <div className="page-loading">
        <span className="loading-mark" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span>Loading</span>
      </div>
    </div>
  )
}

function CurrentPage({ segments }) {
  const root = segments[0] || ''
  switch (root) {
    case '':
      return <Home />
    case 'explore':
      return <Explore />
    case 'search':
      return <Search />
    case 'library':
      return <Library />
    case 'liked':
      return <LikedSongs />
    case 'recent':
      return <RecentlyPlayed />
    case 'playlist':
      return segments[1] ? <Playlist /> : <NotFound />
    case 'album':
      return segments[1] && segments[2] ? <Album /> : <NotFound />
    case 'artist':
      return segments[1] && segments[2] ? <Artist /> : <NotFound />
    case 'mix':
      return <Mix />
    case 'settings':
      return <Settings />
    default:
      return <NotFound />
  }
}

export default function App() {
  const { segments } = useRoute()
  const { settings } = useSettings()

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    root.classList.toggle('reduce-motion', Boolean(settings.reduceMotion))
  }, [settings.theme, settings.reduceMotion])

  useEffect(() => {
    const label = TITLES[segments[0] || '']
    document.title = label && label !== 'Home' ? `${label} · SONORA` : 'SONORA — Your Music. Your World.'
  }, [segments])

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="workspace">
        <TopBar />
        <main className="main-scroll" id="main">
          <Suspense fallback={<PageFallback />}>
            <CurrentPage segments={segments} />
          </Suspense>
        </main>
        <Player />
        <Queue />
      </div>
      <ImportDialog />
    </div>
  )
}
