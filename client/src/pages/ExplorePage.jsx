import { useEffect, useState } from 'react';
import { Play, Disc3, Music2, Sparkles, Headphones, Disc, AudioLines, Layers, X } from 'lucide-react';
import { api } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { usePlayActions, isSourcePlaying, useDocumentTitle } from '../lib/play';
import MediaCard, { ArtistCard } from '../components/MediaCard';
import TrackList from '../components/TrackList';
import { SectionHeader, CardSkeletonGrid, RowSkeleton } from '../components/ui';

const GLYPHS = [Disc3, Music2, Sparkles, Headphones, Disc, AudioLines, Layers, Disc3];

export default function ExplorePage() {
  const [data, setData] = useState(null);
  const [selection, setSelection] = useState(null);
  const [browse, setBrowse] = useState(null);
  const [browseLoading, setBrowseLoading] = useState(false);
  const player = usePlayer();
  const { playAlbum, playPlaylist } = usePlayActions();
  useDocumentTitle('Explore');

  useEffect(() => {
    api.explore().then(setData).catch(() => setData(null));
  }, []);

  const select = async (kind, value) => {
    if (selection?.kind === kind && selection?.value === value) {
      setSelection(null); setBrowse(null); return;
    }
    setSelection({ kind, value });
    setBrowseLoading(true);
    try {
      const d = await api.get(`/api/browse?${kind}=${encodeURIComponent(value)}`);
      setBrowse(d);
    } catch {
      setBrowse({ songs: [], title: value });
    } finally {
      setBrowseLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1 className="page-title">Explore</h1>
          <p className="page-sub">Browse the catalog by genre and mood, then follow the threads that hold your attention.</p>
        </div>
      </div>

      <section className="section">
        <SectionHeader title="Browse by genre" sub="Every release in the SONORA catalog, organized" />
        {!data ? <CardSkeletonGrid count={8} /> : (
          <div className="genre-grid">
            {data.genres.map((g, i) => {
              const Glyph = GLYPHS[i % GLYPHS.length];
              const active = selection?.kind === 'genre' && selection.value === g.name;
              return (
                <button
                  key={g.name}
                  type="button"
                  className={`genre-tile${active ? ' is-active' : ''}`}
                  onClick={() => select('genre', g.name)}
                >
                  <span className="genre-tile__name">{g.name}</span>
                  <span className="genre-tile__count">{g.count} {g.count === 1 ? 'release' : 'tracks'}</span>
                  <span className="genre-tile__glyph"><Glyph size={62} strokeWidth={0.75} /></span>
                </button>
              );
            })}
          </div>
        )}
        {data ? (
          <div className="mood-row" style={{ marginTop: 16 }}>
            <span className="eyebrow" style={{ alignSelf: 'center', marginRight: 6 }}>Mood</span>
            {data.moods.map((m) => (
              <button
                key={m.name}
                type="button"
                className={`chip${selection?.kind === 'mood' && selection.value === m.name ? ' active' : ''}`}
                onClick={() => select('mood', m.name)}
              >
                {m.name}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {selection ? (
        <section className="section" style={{ marginTop: 26 }}>
          <div className="section__head">
            <div>
              <h2 className="section__title">
                {selection.value}
                <span className="badge">{selection.kind === 'genre' ? 'Genre' : 'Mood'}</span>
              </h2>
              <p className="section__sub">{browse?.songs?.length || 0} tracks</p>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => player.playQueue(browse?.songs || [], 0, { type: 'browse', name: selection.value })}
                disabled={!browse?.songs?.length}
              >
                <Play size={12} fill="currentColor" /> Play all
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setSelection(null); setBrowse(null); }}>
                <X size={13} /> Clear
              </button>
            </div>
          </div>
          {browseLoading ? <RowSkeleton count={4} /> : (
            <TrackList
              tracks={browse?.songs || []}
              context={{ type: 'browse', name: selection.value }}
              emptyTitle="Nothing in this selection yet"
              emptyMessage="Try another genre or mood."
            />
          )}
        </section>
      ) : null}

      <section className="section">
        <SectionHeader title="Featured albums" sub="Editorial picks this week" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid">
            {data.featured.map((a) => (
              <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="New releases" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid">
            {data.newReleases.map((a) => (
              <MediaCard key={a.id} item={a} type="album" onPlay={playAlbum} isPlaying={isSourcePlaying(player, 'album', a.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="Artists" sub="Voices shaping the catalog" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid card-grid--artists">
            {data.artists.map((a) => <ArtistCard key={a.id} artist={a} />)}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeader title="Trending now" sub="Most played across SONORA this week" />
        {!data ? <RowSkeleton count={6} /> : (
          <TrackList tracks={data.trending} context={{ type: 'trending', name: 'Trending now' }} />
        )}
      </section>

      <section className="section">
        <SectionHeader title="Curated playlists" />
        {!data ? <CardSkeletonGrid count={6} /> : (
          <div className="card-grid">
            {data.playlists.map((p) => (
              <MediaCard key={p.id} item={p} type="playlist" onPlay={playPlaylist} isPlaying={isSourcePlaying(player, 'playlist', p.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
