import { useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { Link } from '../router'
import { usePlayback } from '../context/PlaybackContext'
import { useToast } from '../context/ToastContext'
import { searchTracks } from '../services/providers/archive'
import { loadSettings } from '../services/settings'

export default function MixCard({ mix, eager = false }) {
  const [busy, setBusy] = useState(false)
  const { playQueue } = usePlayback()
  const { notify } = useToast()

  const handlePlay = async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      const quality = loadSettings().audioQuality
      const tracks = await searchTracks(mix.term, { limit: 8, quality })
      if (!tracks.length) throw new Error('No recordings were found for this mix right now.')
      playQueue(tracks, 0, mix.title)
    } catch (error) {
      notify(error.message || 'This mix could not be loaded.', { tone: 'warn' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="media-card media-card--mix">
      <Link to={`/mix/${mix.id}`} className="media-card__art-wrap" aria-label={`Open ${mix.title}`}>
        <div className={`cover cover--${mix.tone} media-card__art`}>
          <span className="cover__monogram">{mix.monogram}</span>
          <span className="cover__lines" aria-hidden="true" />
        </div>
        <button type="button" className="media-card__play" onClick={handlePlay} aria-label={`Play ${mix.title}`} disabled={busy}>
          {busy ? <Loader2 size={18} className="spin" /> : <Play size={18} fill="currentColor" strokeWidth={0} />}
        </button>
      </Link>
      <div className="media-card__meta">
        <Link to={`/mix/${mix.id}`} className="media-card__title" title={mix.title}>
          {mix.title}
        </Link>
        <span className="media-card__sub">{mix.subtitle}</span>
      </div>
    </article>
  )
}
