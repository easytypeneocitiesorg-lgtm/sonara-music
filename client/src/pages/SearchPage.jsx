import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X, Clock, TrendingUp, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { usePlayActions, isSourcePlaying, useDocumentTitle } from '../lib/play';
import TrackList from '../components/TrackList';
import MediaCard, { ArtistCard } from '../components/MediaCard';
import { EmptyState, RowSkeleton, CardSkeletonGrid } from '../components/ui';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
];

const SUGGESTED = ['Aurelian', 'Ambient', 'Late Night', 'Elise Varenne', 'Cinematic', 'Focus'];

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const initial = params.get('q') || '';
  const [input, setInput] = useState(initial);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [activeSug, setActiveSug] = useState(-1);
  const [history, setHistory] = useState([]);
  const [filter, setFilter] = useState('all');
  const { user } = useAuth();
  const player = usePlayer();
  const { playAlbum, playPlaylist } = usePlayActions();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  useDocumentTitle('Search');

  const loadHistory = useCallback(() => {
    if (!user) { setHistory([]); return; }
    api.searchHistory().then((d) => setHistory(d.history)).catch(() => {});
  }, [user]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  // debounced results
  useEffect(() => {
    const term = input.trim();
    if (!term) { setResults(null); setLoading(false); return undefined; }
    setLoading(true);
    const t = setTimeout(() => {
      api.search(term)
        .then((d) => setResults(d))
        .catch(() => setResults({ query: term, songs: [], artists: [], albums: [], playlists: [] }))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [input]);

  // debounced suggestions
  useEffect(() => {
    const term = input.trim();
    if (term.length < 1) { setSuggestions([]); return undefined; }
    const t = setTimeout(() => {
      api.suggestions(term).then((d) => setSuggestions(d.suggestions)).catch(() => setSuggestions([]));
    }, 180);
    return () => clearTimeout(t);
  }, [input]);

  useEffect(() => {
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setShowSuggest(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const submit = (term = input) => {
    const q = term.trim();
    if (!q) return;
    setShowSuggest(false);
    setActiveSug(-1);
    setParams({ q }, { replace: true });
    if (user) api.addSearchHistory(q).then(loadHistory).catch(() => {});
    inputRef.current?.blur();
  };

  const clear = () => {
    setInput('');
    setResults(null);
    setSuggestions([]);
    setParams({}, { replace: true });
    inputRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSug((i) => Math.min(suggestions.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSug((i) => Math.max(-1, i - 1));
    } else if (e.key === 'Enter') {
      if (activeSug >= 0 && suggestions[activeSug]) {
        const s = suggestions[activeSug];
        if (s.type === 'artist') { setShowSuggest(false); navigate(`/artist/${s.id}`); return; }
        setInput(s.label); submit(s.label);
      } else submit();
    } else if (e.key === 'Escape') {
      setShowSuggest(false);
    }
  };

  const counts = results ? {
    all: results.songs.length + results.artists.length + results.albums.length + results.playlists.length,
    songs: results.songs.length,
    artists: results.artists.length,
    albums: results.albums.length,
    playlists: results.playlists.length,
  } : {};
  const noResults = results && counts.all === 0;
  const activeResults = results ? (filter === 'all' ? results : { [filter]: results[filter] }) : null;

  return (
    <div className="page">
      <div className="search-hero">
        <h1 className="page-title">Search</h1>
        <p className="page-sub">Find songs, artists, albums and playlists across your library and the SONORA catalog.</p>

        <div className="search-box" ref={wrapRef}>
          <Search size={18} className="search-box__icon" />
          <input
            ref={inputRef}
            className="input"
            value={input}
            onChange={(e) => { setInput(e.target.value); setShowSuggest(true); setActiveSug(-1); }}
            onFocus={() => setShowSuggest(true)}
            onKeyDown={onKeyDown}
            placeholder="Search SONORA"
            aria-label="Search"
            autoFocus
          />
          {input ? (
            <div className="search-box__clear">
              <button type="button" className="icon-btn" onClick={clear} aria-label="Clear search"><X size={15} /></button>
            </div>
          ) : <span className="search-box__kbd">⌘K</span>}

          {showSuggest && input.trim() && suggestions.length > 0 ? (
            <div className="suggestions">
              {suggestions.map((s, i) => (
                <button
                  key={`${s.type}-${s.id}-${i}`}
                  type="button"
                  className={`suggestion${activeSug === i ? ' is-active' : ''}`}
                  onMouseEnter={() => setActiveSug(i)}
                  onClick={() => {
                    if (s.type === 'artist') { setShowSuggest(false); navigate(`/artist/${s.id}`); return; }
                    if (s.type === 'album') { setShowSuggest(false); navigate(`/album/${s.id}`); return; }
                    setInput(s.label); submit(s.label);
                  }}
                >
                  <Search size={13} style={{ color: 'var(--muted)' }} />
                  <span className="truncate">{s.label}</span>
                  <span className="suggestion__type">{s.type}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {history.length ? (
          <div className="search-history">
            <span className="search-history__label">Recent</span>
            {history.map((h) => (
              <button key={h} type="button" className="chip chip--plain" onClick={() => { setInput(h); submit(h); }}>
                <Clock size={11} /> {h}
              </button>
            ))}
            <button
              type="button"
              className="icon-btn"
              style={{ width: 26, height: 26 }}
              aria-label="Clear search history"
              onClick={() => api.clearSearchHistory().then(loadHistory).catch(() => {})}
            >
              <Trash2 size={12} />
            </button>
          </div>
        ) : null}
      </div>

      {!input.trim() ? (
        <section className="section">
          <div className="section__head"><h2 className="section__title">Start with a mood</h2></div>
          <div className="mood-row">
            {SUGGESTED.map((s) => (
              <button key={s} type="button" className="chip" onClick={() => { setInput(s); submit(s); }}>
                <TrendingUp size={11} /> {s}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {results ? (
        <div className="filter-tabs" style={{ marginTop: 26 }}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip${filter === f.id ? ' active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              <span style={{ opacity: 0.55 }}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
      ) : null}

      {loading && !results ? <div style={{ marginTop: 28 }}><RowSkeleton count={5} /></div> : null}

      {noResults && !loading ? (
        <div style={{ marginTop: 30 }}>
          <EmptyState
            icon={Search}
            title={`No results for “${results.query}”`}
            message="Check the spelling, or try a different artist, album or mood."
            action={<button type="button" className="btn btn--outline" onClick={clear}>Clear search</button>}
          />
        </div>
      ) : null}

      {activeResults && !noResults ? (
        <>
          {(filter === 'all' || filter === 'songs') && activeResults.songs?.length ? (
            <section className="result-group">
              <div className="result-group__head">
                <h2 className="result-group__title">Songs</h2>
                <span className="text-muted" style={{ fontSize: 11.5 }}>{activeResults.songs.length} results</span>
              </div>
              <TrackList
                tracks={activeResults.songs}
                context={{ type: 'search', name: `Search: ${results.query}` }}
                showAlbum={filter === 'songs'}
              />
            </section>
          ) : null}

          {(filter === 'all' || filter === 'artists') && activeResults.artists?.length ? (
            <section className="result-group">
              <div className="result-group__head"><h2 className="result-group__title">Artists</h2></div>
              <div className="card-grid card-grid--artists">
                {activeResults.artists.map((a) => <ArtistCard key={a.id} artist={a} />)}
              </div>
            </section>
          ) : null}

          {(filter === 'all' || filter === 'albums') && activeResults.albums?.length ? (
            <section className="result-group">
              <div className="result-group__head"><h2 className="result-group__title">Albums</h2></div>
              <div className="card-grid">
                {activeResults.albums.map((a) => (
                  <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
                ))}
              </div>
            </section>
          ) : null}

          {(filter === 'all' || filter === 'playlists') && activeResults.playlists?.length ? (
            <section className="result-group">
              <div className="result-group__head"><h2 className="result-group__title">Playlists</h2></div>
              <div className="card-grid">
                {activeResults.playlists.map((p) => (
                  <MediaCard key={p.id} item={p} type="playlist" onPlay={playPlaylist} isPlaying={isSourcePlaying(player, 'playlist', p.id)} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
