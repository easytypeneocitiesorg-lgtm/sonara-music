import { useMemo, useState } from 'react'
import { ArrowRight, Play, Shuffle } from 'lucide-react'
import { Link, useRoute } from '../router'
import { SectionHeader, RowSkeleton, CardSkeletonRow } from '../components/ui'
import TrackRow from '../components/TrackRow'
import AlbumCard from '../components/AlbumCard'
import ArtistCard from '../components/ArtistCard'
import useAsync from '../hooks/useAsync'
import { GENRES, GENRE_BY_ID } from '../services/catalog'
import { searchTracks, searchAlbums, searchArtists } from '../services/providers/archive'
import { loadSettings } from '../services/settings'
import { usePlayback } from '../context/PlaybackContext'

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function Explore() {
  const { query } = useRoute()
  const initial = GENRE_BY_ID[query.get('genre')] || GENRES[0]
  const [genre, setGenre] = useState(initial)
  const { playQueue } = usePlayback()
  const quality = loadSettings().audioQuality

  const result = useAsync(
    () =>
      Promise.all([
        searchTracks(genre.term, { limit: 10, quality }),
        searchAlbums(genre.term, { limit: 6 }),
        searchArtists(genre.term, { limit: 6 }),
        searchAlbums('', { limit: 6, sort: 'publicdate desc' }),
      ]).then(([tracks, albums, artists, fresh]) => ({ tracks, albums, artists, fresh })),
    [genre.id]
  )

  const tracks = result.data?.tracks || []
  const albums = result.data?.albums || []
  const artists = result.data?.artists || []
  const fresh = result.data?.fresh || []

  const playAll = (list) => {
    if (!list.length) return
    playQueue(list, 0, `${genre.name} on SONORA`)
  }

  const tiles = useMemo(() => GENRES, [])

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Browse</p>
        <h1>Explore</h1>
        <p className="page-head__lede">
          Twelve doorways into the archive. Every genre is a live search across openly licensed recordings — pick one
          and press play.
        </p>
      </header>

      <section className="section section--tight">
        <div className="genre-grid">
          {tiles.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={`genre-tile${item.id === genre.id ? ' is-active' : ''}`}
              onClick={() => setGenre(item)}
              aria-pressed={item.id === genre.id}
            >
              <span className="genre-tile__index">{String(index + 1).padStart(2, '0')}</span>
              <span className="genre-tile__body">
                <span className="genre-tile__name">{item.name}</span>
                <span className="genre-tile__note">{item.note}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <SectionHeader
          title={`${genre.name} recordings`}
          subtitle={`${genre.note} · streamed from the Internet Archive`}
          action={
            <div className="button-row">
              <button type="button" className="button button--primary button--sm" onClick={() => playAll(tracks)} disabled={!tracks.length}>
                <Play size={13} fill="currentColor" strokeWidth={0} /> Play all
              </button>
              <button type="button" className="button button--ghost button--sm" onClick={() => playAll(shuffleList(tracks))} disabled={!tracks.length}>
                <Shuffle size={13} /> Shuffle
              </button>
            </div>
          }
        />

        {result.loading ? <RowSkeleton count={7} /> : null}

        {result.error && !result.loading ? (
          <div className="inline-error">
            <span>{result.error}</span>
            <button type="button" className="button button--ghost button--sm" onClick={result.reload}>
              Try again
            </button>
          </div>
        ) : null}

        {!result.loading && !result.error ? (
          tracks.length ? (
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
          ) : (
            <p className="muted">Nothing came back for this genre right now. Try another doorway.</p>
          )
        ) : null}
      </section>

      <section className="section">
        <SectionHeader title={`${genre.name} albums`} subtitle="Full records, playable end to end" />
        {result.loading ? <CardSkeletonRow count={6} /> : null}
        {!result.loading && !result.error ? (
          <div className="card-grid">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : null}
      </section>

      {artists.length ? (
        <section className="section">
          <SectionHeader title="Artists in this corner" subtitle="Follow an artist to keep them in your library" />
          <div className="card-grid card-grid--artists">
            {artists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <SectionHeader
          title="Newly archived"
          subtitle="The latest uploads to the open music collection"
          action={
            <Link to="/search?q=field%20recording" className="text-link">
              Search deeper <ArrowRight size={13} />
            </Link>
          }
        />
        {result.loading ? <CardSkeletonRow count={6} /> : null}
        {!result.loading && !result.error ? (
          <div className="card-grid">
            {fresh.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  )
}
