export default function BrandMark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" stroke="currentColor" strokeWidth="1.3" opacity="0.9" />
      <circle cx="16" cy="16" r="3.4" fill="currentColor" />
      <path d="M16 3.5a12.5 12.5 0 0 1 11.9 8.7" stroke="currentColor" strokeWidth="1.3" opacity="0.35" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="row" style={{ gap: 10 }}>
      <span className="brand-mark"><BrandMark size={21} /></span>
      <span className="brand-word">Sonora</span>
    </div>
  );
}
