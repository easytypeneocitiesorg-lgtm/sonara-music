import { Link } from '../router'
import { Artwork } from './ui'

export default function ArtistCard({ artist }) {
  const target = artist.provider === 'jamendo'
    ? `/artist/jamendo/${encodeURIComponent(artist.name)}`
    : `/artist/archive/${encodeURIComponent(artist.name)}`

  return (
    <article className="media-card media-card--artist">
      <Link to={target} className="media-card__art-wrap media-card__art-wrap--round" aria-label={`Open ${artist.name}`}>
        <Artwork src={artist.artwork} title={artist.name} className="media-card__art media-card__art--round" rounded="full" />
      </Link>
      <div className="media-card__meta media-card__meta--center">
        <Link to={target} className="media-card__title" title={artist.name}>
          {artist.name}
        </Link>
        <span className="media-card__sub">Artist</span>
      </div>
    </article>
  )
}
