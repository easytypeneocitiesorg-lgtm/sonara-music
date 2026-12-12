import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { useDocumentTitle } from '../lib/play';

export default function NotFoundPage() {
  const navigate = useNavigate();
  useDocumentTitle('Page not found');

  return (
    <div className="page">
      <div style={{ padding: '70px 0 40px', maxWidth: 520 }}>
        <div className="hero__eyebrow">Error 404</div>
        <h1 className="page-title" style={{ marginTop: 12 }}>This page does not exist</h1>
        <p className="page-sub" style={{ marginTop: 10 }}>
          The link may be broken, or the page may have moved. Everything else in SONORA is one click away.
        </p>
        <div className="row" style={{ gap: 8, marginTop: 24 }}>
          <button type="button" className="btn btn--primary" onClick={() => navigate('/')}><Home size={14} /> Go home</button>
          <Link to="/explore" className="btn btn--outline"><Compass size={14} /> Explore music</Link>
        </div>
      </div>
    </div>
  );
}

export function ScrollToTop({ scrollRef }) {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [pathname, search, scrollRef]);
  return null;
}
