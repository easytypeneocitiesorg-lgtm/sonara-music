import { Link } from 'react-router-dom';
import { Music2, Check, AlertCircle, Info } from 'lucide-react';
import { useUI } from '../context/UIContext';

export function Toasts() {
  const { toasts, dismissToast } = useUI();
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.type === 'error' ? ' toast--error' : t.type === 'success' ? ' toast--success' : ''}`} onClick={() => dismissToast(t.id)} role="status">
          {t.type === 'error' ? <AlertCircle size={14} /> : t.type === 'success' ? <Check size={14} /> : <Info size={14} />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Music2, title, message, action, children }) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon"><Icon size={22} strokeWidth={1.5} /></span>
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action || children}
    </div>
  );
}

export function CoverArt({ src, srcs, alt = '', fallbackSize = 20 }) {
  const list = (srcs && srcs.length ? srcs : src ? [src] : []).filter(Boolean).slice(0, 4);
  if (list.length > 1) {
    return (
      <div className="hero__art--collage" style={{ width: '100%', height: '100%' }}>
        {list.map((s, i) => <img key={`${s}-${i}`} src={s} alt="" loading="lazy" />)}
        {Array.from({ length: Math.max(0, 4 - list.length) }).map((_, i) => <div key={`f-${i}`} style={{ background: '#151515' }} />)}
      </div>
    );
  }
  if (list.length === 1) return <img src={list[0]} alt={alt} loading="lazy" />;
  return (
    <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: 'linear-gradient(145deg,#1d1d1d,#101010)', color: '#4a4a4a' }}>
      <Music2 size={fallbackSize} strokeWidth={1.4} />
    </div>
  );
}

export function SectionHeader({ title, sub, to, linkLabel = 'View all', children }) {
  return (
    <div className="section__head">
      <div>
        <h2 className="section__title">{title}</h2>
        {sub ? <p className="section__sub">{sub}</p> : null}
      </div>
      {to ? <Link to={to} className="section__link">{linkLabel}</Link> : children}
    </div>
  );
}

export function CardSkeletonGrid({ count = 6 }) {
  return (
    <div className="card-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="skeleton" style={{ aspectRatio: '1 / 1', width: '100%' }} />
          <div className="skeleton" style={{ height: 11, width: '78%' }} />
          <div className="skeleton" style={{ height: 9, width: '48%' }} />
        </div>
      ))}
    </div>
  );
}

export function RowSkeleton({ count = 6 }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: 48, width: '100%' }} />
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '80px 0', color: 'var(--muted)', fontSize: 12 }}>
      <span className="spinner" /> {label}…
    </div>
  );
}
