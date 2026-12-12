import { useEffect, useMemo, useState } from 'react'
import { Loader2, Search as SearchIcon, SlidersHorizontal, X } from 'lucide-react'
import { Link, useNavigate, useRoute } from '../router'
import { EmptyState, SectionHeader, RowSkeleton, CardSkeletonRow } from '../components/ui'
import TrackRow from '../components/TrackRow'
import AlbumCard from '../components/AlbumCard'
import ArtistCard from '../components/ArtistCard'
import PlaylistCard from '../components/PlaylistCard'
import useAsync from '../hooks/useAsync'
import useDebounced from '../hooks/useDebounce'
import { searchEverything } from '../services/providers'
import { loadSettings } from '../services/settings'
import { useLibrary } from '../context/LibraryContext'

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
]

const SUGGESTIONS = ['jazz', 'piano', 'blues', 'string quartet', 'lofi', 'field recording', 'organ', 'gospel']

export default function Search() {
  const { query, path } = useRoute()
  const navigate = useNavigate()
  const urlTerm = query.get('q') || ''
  const [term, setTerm] = useState(urlTerm)
  const [tab, setTab] = useState('all')
  const { imports, likedTracks, playlists, recent } = useLibrary()

  useEffect(() => {
    setTerm(urlTerm)
  }, [urlTerm])

  const debounced = useDebounced(term, 450)
  const activeTerm = urlTerm.trim()

  useEffect(() => {
    if (path !== '/search') return
    const trimmed = debounced.trim()
    if (trimmed === urlTerm.trim()) return
    if (!trimmed) {
      navigate('/search', { replace: true })
      return
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const localTracks = useMemo(() => {
    const pool = new Map()
    ;[...imports, ...likedTracks, ...recent.map((entry) => entry.track)].forEach((track) => {
      if (track && track.id && !pool.has(track.id)) pool.set(track.id, track)
    })
    return [...pool.values()]
  }, [imports, likedTracks, recent])

  const localMatches = useMemo(() => {
    if (!activeTerm) return []
    const needle = activeTerm.toLowerCase()
    return localTracks.filter((track) =>
      `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(needle)
    )
  }, [localTracks, activeTerm])

  const localPlaylists = useMemo(() => {
    if (!activeTerm) return []
    const needle = activeTerm.toLowerCase()
    return playlists.filter((playlist) => playlist.name.toLowerCase().includes(needle))
  }, [playlists, activeTerm])

  const results = useAsync(
    () =>
      activeTerm
        ? searchEverything(activeTerm, { limit: 8, quality: loadSettings().audioQuality })
        : Promise.resolve({ tracks: [], albums: [], artists: [], notices: [] }),
    [activeTerm]
  )

  const data = results.data || { tracks: [], albums: [], artists: [], notices: [] }
  const tracks = [...localMatches, ...data.tracks.filter((track) => !localMatches.some((local) => local.id === track.id))]
  const totalResults = tracks.length + data.albums.length + data.artists.length + localPlaylists.length

  const showTracks = tab === 'all' || tab === 'tracks'
  const showAlbums = tab === 'all' || tab === 'albums'
  const showArtists = tab === 'all' || tab === 'artists'
  const showPlaylists = tab === 'all' || tab === 'playlists'

  const submit = (event) => {
    event.preventDefault()
    const trimmed = term.trim()
    if (!trimmed) return
    navigate(`/search?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <div className="page">
      <header className="page-head page-head--search">
        <p className="eyebrow">Search</p>
        <h1>Find your next record</h1>
        <form className="search-field" onSubmit={submit} role="search">
          <SearchIcon size={19} aria-hidden="true" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Tracks, albums, artists, playlists"
            aria-label="Search"
            autoComplete="off"
          />
          {results.loading && activeTerm ? <Loader2 size={16} className="spin search-field__status" /> : null}
          {term ? (
            <button type="button" className="icon-button icon-button--subtle" onClick={() => setTerm('')} aria-label="Clear search">
              <X size={16} />
            </button>
          ) : null}
        </form>
        <p className="page-head__hint">
          Searches your library instantly, then the Internet Archive
          {loadSettings().providerJamendo && loadSettings().jamendoClientId ? ' and Jamendo' : ''}.
        </p>
      </header>

      {!activeTerm ? (
        <section className="section">
          <SectionHeader title="Try a search" subtitle="Or start from a genre in Explore" />
          <div className="chip-row">
            {SUGGESTIONS.map((suggestion) => (
              <button
                type="button"
                key={suggestion}
                className="chip"
                onClick={() => navigate(`/search?q=${encodeURIComponent(suggestion)}`)}
              >
                {suggestion}
              </button>
            ))}
            <Link to="/explore" className="chip chip--link">
              Browse genres
            </Link>
          </div>
          <div className="search-notes">
            <article className="note-card">
              <h3>Real results only</h3>
              <p>
                SONORA queries the Internet Archive's public search index directly from your browser. If nothing
                matches, you will see an empty state — never invented tracks.
              </p>
            </article>
            <article className="note-card">
              <h3>Search what you own</h3>
              <p>
                Imported files and saved tracks are indexed locally, so your own music shows up first and works
                without a connection.
              </p>
            </article>
            <article className="note-card">
              <h3>Add Jamendo</h3>
              <p>
                Jamendo is optional. Drop a free client ID into Settings to widen search to their independent
                catalogue.
              </p>
            </article>
          </div>
        </section>
      ) : null}

      {activeTerm ? (
        <>
          <div className="result-bar">
            <div className="result-bar__tabs" role="tablist" aria-label="Result type">
              {TABS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`tab${tab === item.id ? ' is-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="result-bar__count">
              {results.loading ? 'Searching…' : `${totalResults} ${totalResults === 1 ? 'result' : 'results'} for “${activeTerm}”`}
            </p>
          </div>

          {data.notices?.length ? (
            <div className="notice-stack">
              {data.notices.map((notice, index) => (
                <div className="notice" key={`${notice.provider}-${index}`}>
                  <SlidersHorizontal size={14} />
                  <span>{notice.message}</span>
                  {notice.config ? (
                    <Link to="/settings" className="text-link">
                      Open Settings
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {results.loading ? (
            <section className="section">
              <RowSkeleton count={5} />
              <div style={{ height: 28 }} />
              <CardSkeletonRow count={6} />
            </section>
          ) : null}

          {results.error && !results.loading ? (
            <div className="inline-error">
              <span>{results.error}</span>
              <button type="button" className="button button--ghost button--sm" onClick={results.reload}>
                Try again
              </button>
            </div>
          ) : null}

          {!results.loading && !results.error ? (
            <>
              {showTracks && tracks.length ? (
                <section className="section">
                  <SectionHeader
                    title="Tracks"
                    subtitle={localMatches.length ? `${localMatches.length} from your library` : 'Streamed from open sources'}
                  />
                  <div className="track-table">
                    <div className="track-table__head">
                      <span>#</span>
                      <span>Title</span>
                      <span>Album</span>
                      <span className="track-table__head-right">Time</span>
                      <span />
                    </div>
                    {tracks.map((track, index) => (
                      <TrackRow key={track.id} track={track} tracks={tracks} index={index} />
                    ))}
                  </div>
                </section>
              ) : null}

              {showAlbums && data.albums.length ? (
                <section className="section">
                  <SectionHeader title="Albums" subtitle="Records that match your search" />
                  <div className="card-grid">
                    {data.albums.map((album) => (
                      <AlbumCard key={album.id} album={album} />
                    ))}
                  </div>
                </section>
              ) : null}

              {showArtists && data.artists.length ? (
                <section className="section">
                  <SectionHeader title="Artists" subtitle="Names behind the recordings" />
                  <div className="card-grid card-grid--artists">
                    {data.artists.map((artist) => (
                      <ArtistCard key={artist.id} artist={artist} />
                    ))}
                  </div>
                </section>
              ) : null}

              {showPlaylists && localPlaylists.length ? (
                <section className="section">
                  <SectionHeader title="Your playlists" subtitle="On this device" />
                  <div className="card-grid">
                    {localPlaylists.map((playlist) => (
                      <PlaylistCard key={playlist.id} playlist={playlist} />
                    ))}
                  </div>
                </section>
              ) : null}

              {totalResults === 0 ? (
                <EmptyState
                  icon={SearchIcon}
                  title="Nothing matched that search"
                  description="Try a broader term, check the spelling, or browse a genre instead. The archive indexes titles, creators and subjects — not lyrics."
                  action={
                    <div className="button-row">
                      <Link to="/explore" className="button button--primary">
                        Browse genres
                      </Link>
                      <button type="button" className="button button--ghost" onClick={() => setTerm('')}>
                        Clear search
                      </button>
                    </div>
                  }
                />
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
