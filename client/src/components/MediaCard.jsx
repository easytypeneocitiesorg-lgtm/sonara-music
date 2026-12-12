import { Link } from 'react-router-dom';
import { Play, Pause } from 'lucide-react';
import { CoverArt } from './ui';

/**
 * Album / playlist card. `type` is 'album' | 'playlist'.
 */
export default function MediaCard({ item, type = 'album', onPlay, isPlaying = false }) {
  const title = type === 'album' ? item.title : item.name;
  const to = type === 'album' ? `/album/${item.id}` : `/playlist/${item.id}`;
  const sub = type === 'album'
    ? `${item.year || ''}${item.year ? ' · ' : ''}${item.artist?.name || ''}`
    : item.isCurated ? 'SONORA Curated' : item.ownerName || 'Playlist';
  const covers = type === 'playlist' ? (item.coverUrls?.length ? item.coverUrls : item.coverUrl ? [item.coverUrl] : []) : null;

  return (
    <div className="media-card">
      <Link to={to} className="media-card__art" aria-label={`Open ${title}`}>
        <CoverArt src={item.coverUrl} srcs={covers} alt={title} />
        <span className="media-card__scrim" />
        {item.isCurated ? <span className="media-card__badge badge badge--solid">Curated</span> : null}
        <button
          type="button"
          className="media-card__play"
          aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPlay?.(item); }}
        >
          {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" style={{ marginLeft: 1 }} />}
        </button>
      </Link>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <Link to={to} className="media-card__title">{title}</Link>
        <div className="media-card__sub">{sub}</div>
      </div>
    </div>
  );
}

export function ArtistCard({ artist }) {
  return (
    <div className="artist-card">
      <Link to={`/artist/${artist.id}`} className="artist-card__img" aria-label={`Open ${artist.name}`}>
        <CoverArt src={artist.imageUrl} alt={artist.name} />
      </Link>
      <Link to={`/artist/${artist.id}`} className="artist-card__name">{artist.name}</Link>
      <div className="artist-card__sub">Artist</div>
    </div>
  );
}
