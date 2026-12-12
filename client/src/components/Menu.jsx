import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, MoreVertical } from 'lucide-react';

/**
 * Anchored dropdown menu. Items: { label, icon, onClick, danger, separator, heading }
 */
export default function Menu({ anchor, items, onClose, align = 'left' }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ top: anchor?.y ?? 0, left: anchor?.x ?? 0 });

  useLayoutEffect(() => {
    if (!ref.current || !anchor) return;
    const rect = ref.current.getBoundingClientRect();
    const pad = 10;
    let left = align === 'right' ? anchor.x - rect.width : anchor.x;
    let top = anchor.y;
    if (left + rect.width > window.innerWidth - pad) left = window.innerWidth - rect.width - pad;
    if (left < pad) left = pad;
    if (top + rect.height > window.innerHeight - pad) top = Math.max(pad, anchor.y - rect.height - 4);
    setPos({ top, left });
  }, [anchor, align]);

  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onScroll = () => onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  if (!anchor) return null;

  return createPortal(
    <div className="menu" ref={ref} style={{ top: pos.top, left: pos.left }} role="menu">
      {items.map((item, i) => {
        if (item.separator) return <div className="menu__sep" key={`sep-${i}`} />;
        if (item.heading) return <div className="menu__label" key={`h-${i}`}>{item.heading}</div>;
        const Icon = item.icon;
        return (
          <button
            key={item.label + i}
            type="button"
            role="menuitem"
            className={`menu__item${item.danger ? ' menu__item--danger' : ''}`}
            onClick={(e) => { e.stopPropagation(); onClose(); item.onClick?.(); }}
          >
            {Icon ? <Icon size={14} strokeWidth={1.8} /> : null}
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

export function useMenu() {
  const [anchor, setAnchor] = useState(null);
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    setAnchor({ x: r.right, y: r.bottom + 4 });
  };
  const close = () => setAnchor(null);
  return { anchor, open, close, setAnchor };
}

export function MoreButton({ items, align = 'right', icon = 'horizontal', label = 'More options', className = '' }) {
  const { anchor, open, close } = useMenu();
  const Icon = icon === 'vertical' ? MoreVertical : MoreHorizontal;
  return (
    <>
      <button type="button" className={`icon-btn ${className}`} aria-label={label} onClick={open}>
        <Icon size={16} />
      </button>
      {anchor ? <Menu anchor={anchor} items={items} onClose={close} align={align} /> : null}
    </>
  );
}
