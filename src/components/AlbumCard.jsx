import { useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { Link } from '../router'
import { Artwork } from './ui'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'
import { loadAlbum } from '../services/providers'

export default function AlbumCard({ album, eager = false }) {
  const [busy, setBusy] = useState(false)
  const { playQueue } = usePlayback()
  const { notify } = useToast()

  const handlePlay = async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      const detail = await loadAlbum(album.provider || 'archive', album.id)
      playQueue(detail.tracks, 0, detail.title)
    } catch (error) {
      notify(error.message || 'That album could not be loaded.', { tone: 'warn' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="media-card">
      <Link to={`/album/${album.provider || 'archive'}/${encodeURIComponent(album.id)}`} className="media-card__art-wrap" aria-label={`Open ${album.title}`}>
        <Artwork src={album.artwork} title={album.title} className="media-card__art" rounded="md" eager={eager} />
        <button type="button" className="media-card__play" onClick={handlePlay} aria-label={`Play ${album.title}`} disabled={busy}>
          {busy ? <Loader2 size={18} className="spin" /> : <Play size={18} fill="currentColor" strokeWidth={0} />}
        </button>
      </Link>
      <div className="media-card__meta">
        <Link to={`/album/${album.provider || 'archive'}/${encodeURIComponent(album.id)}`} className="media-card__title" title={album.title}>
          {album.title}
        </Link>
        {album.provider === 'archive' && album.artist ? (
          <Link to={`/artist/archive/${encodeURIComponent(album.artist)}`} className="media-card__sub" title={album.artist}>
            {album.artist}
          </Link>
        ) : (
          <span className="media-card__sub" title={album.artist}>{album.artist}</span>
        )}
      </div>
    </article>
  )
}
