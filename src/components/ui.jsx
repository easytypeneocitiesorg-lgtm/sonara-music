import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Pause, Play } from 'lucide-react'
import { initials, seedFrom } from '../services/format'

const TONES = ['graphite', 'smoke', 'ash', 'frost']

export function Artwork({ src, alt = '', title = '', className = '', rounded = 'md', eager = false }) {
  const tone = TONES[seedFrom(title || alt || 'sonora') % TONES.length]
  const monogram = initials(title || alt || 'Sonora')
  return (
    <div className={`artwork artwork--${rounded} ${className}`}>
      {src ? (
        <img
          src={src}
          alt={alt || (title ? `${title} cover` : 'Cover art')}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={(event) => {
            event.currentTarget.style.display = 'none'
            const fallback = event.currentTarget.nextElementSibling
            if (fallback) fallback.classList.add('is-visible')
          }}
        />
      ) : null}
      <div
        className={`artwork-fallback artwork-fallback--${tone}${src ? '' : ' is-visible'}`}
        aria-hidden={src ? 'true' : 'false'}
      >
        <span>{monogram}</span>
      </div>
    </div>
  )
}

export function PlayButton({ playing = false, onClick, label, size = 'md', variant = 'solid', disabled = false }) {
  return (
    <button
      type="button"
      className={`play-button play-button--${size} play-button--${variant}${playing ? ' is-playing' : ''}`}
      onClick={onClick}
      aria-label={label || (playing ? 'Pause' : 'Play')}
      disabled={disabled}
    >
      {playing ? <Pause size={size === 'lg' ? 26 : 16} strokeWidth={0} fill="currentColor" /> : <Play size={size === 'lg' ? 26 : 16} strokeWidth={0} fill="currentColor" />}
    </button>
  )
}

export function SectionHeader({ title, subtitle, action, children }) {
  return (
    <header className="section-header">
      <div className="section-header__text">
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action || children ? <div className="section-header__action">{action || children}</div> : null}
    </header>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon ? (
        <div className="empty-state__icon">
          <Icon size={22} strokeWidth={1.5} />
        </div>
      ) : null}
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ width = '100%', height = 14, radius = 6, className = '' }) {
  return <span className={`skeleton ${className}`} style={{ width, height, borderRadius: radius }} aria-hidden="true" />
}

export function CardSkeletonRow({ count = 6 }) {
  return (
    <div className="card-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="card-skeleton" key={index}>
          <Skeleton height={0} className="skeleton--square" radius={10} />
          <Skeleton width="70%" height={12} />
          <Skeleton width="45%" height={10} />
        </div>
      ))}
    </div>
  )
}

export function RowSkeleton({ count = 6 }) {
  return (
    <div className="row-skeleton" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="row-skeleton__item" key={index}>
          <Skeleton width={40} height={40} radius={8} />
          <div className="row-skeleton__text">
            <Skeleton width="40%" height={11} />
            <Skeleton width="24%" height={9} />
          </div>
          <Skeleton width={42} height={10} />
        </div>
      ))}
    </div>
  )
}

export function Chip({ children, active = false, onClick, title }) {
  return (
    <button type="button" className={`chip${active ? ' is-active' : ''}`} onClick={onClick} title={title}>
      {children}
    </button>
  )
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const timer = setTimeout(() => {
      const focusable = ref.current?.querySelector('input, button, textarea, select')
      focusable?.focus()
    }, 30)
    return () => {
      document.removeEventListener('keydown', onKey)
      clearTimeout(timer)
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="modal-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal__head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer ? <div className="modal__foot">{footer}</div> : null}
      </div>
    </div>,
    document.body
  )
}
