import { Link } from '../router'
import { ArrowLeft, Home as HomeIcon } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="page">
      <div className="empty-state" style={{ marginTop: 40 }}>
        <span className="empty-state__icon">
          <HomeIcon size={20} strokeWidth={1.4} />
        </span>
        <p className="eyebrow">Error 404</p>
        <h3>This page is not on the record</h3>
        <p>
          The address you followed does not match anything in SONORA. It may have been a playlist that was deleted, or a
          link with a typo.
        </p>
        <div className="empty-state__action button-row">
          <Link to="/" className="button button--primary">
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <Link to="/explore" className="button button--ghost">
            Explore music
          </Link>
        </div>
      </div>
    </div>
  )
}
