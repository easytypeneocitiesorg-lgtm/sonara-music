import { useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { Link } from '../router'
import { Artwork } from './ui'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'

export default function PlaylistCard({ playlist }) {
  const [busy, setBusy] = useState(false)
  const { playQueue } = usePlayback()
  const { notify } = useToast()
  const cover = playlist.tracks?.[0]?.artwork || ''
  const count = playlist.tracks?.length || 0

  const handlePlay = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!count || busy) {
      if (!count) notify('Add a few tracks to this playlist first.', { tone: 'warn' })
      return
    }
    setBusy(true)
    playQueue(playlist.tracks, 0, playlist.name)
    setTimeout(() => setBusy(false), 350)
  }

  return (
    <article className="media-card">
      <Link to={`/playlist/${playlist.id}`} className="media-card__art-wrap" aria-label={`Open ${playlist.name}`}>
        <Artwork src={cover} title={playlist.name} className="media-card__art" rounded="md" />
        <button type="button" className="media-card__play" onClick={handlePlay} aria-label={`Play ${playlist.name}`}>
          {busy ? <Loader2 size={18} className="spin" /> : <Play size={18} fill="currentColor" strokeWidth={0} />}
        </button>
      </Link>
      <div className="media-card__meta">
        <Link to={`/playlist/${playlist.id}`} className="media-card__title" title={playlist.name}>
          {playlist.name}
        </Link>
        <span className="media-card__sub">
          Playlist · {count} {count === 1 ? 'track' : 'tracks'}
        </span>
      </div>
    </article>
  )
}
