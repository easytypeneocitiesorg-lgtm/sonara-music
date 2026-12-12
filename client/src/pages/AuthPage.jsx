import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Wordmark } from '../components/Brand';
import { useDocumentTitle } from '../lib/play';

const DEMO = { email: 'demo@sonora.app', password: 'sonora2024' };

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useDocumentTitle(isRegister ? 'Create account' : 'Sign in');

  const [form, setForm] = useState({ email: '', password: '', displayName: '', username: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const from = location.state?.from || '/';

  useEffect(() => {
    setError('');
  }, [mode]);

  if (user) {
    return <NavigateTo to={from} />;
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isRegister) {
        await register({
          email: form.email.trim(),
          password: form.password,
          displayName: form.displayName.trim(),
          username: form.username.trim(),
        });
      } else {
        await login(form.email.trim(), form.password);
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const useDemo = () => {
    setForm((f) => ({ ...f, email: DEMO.email, password: DEMO.password }));
    setError('');
  };

  return (
    <div className="auth-layout">
      <div className="auth-visual">
        <div className="auth-visual__rings" aria-hidden="true">
          <svg width="520" height="520" viewBox="0 0 520 520">
            {[110, 165, 220, 255].map((r) => <circle key={r} cx="260" cy="260" r={r} strokeWidth="1" />)}
          </svg>
        </div>
        <div className="auth-visual__content">
          <Wordmark />
          <div style={{ marginTop: 54 }}>
            <div className="auth-visual__tag">SONORA · Music streaming</div>
            <h2 className="auth-visual__title">
              Your Music.
              <span>Your World.</span>
            </h2>
            <p className="auth-visual__sub">
              A quiet place to listen. Build a library from the SONORA catalog, upload your own recordings, and keep everything arranged exactly how you like it.
            </p>
          </div>
          <div className="auth-visual__foot" style={{ marginTop: 64 }}>
            <Link to="/explore">Browse the catalog without an account</Link>
          </div>
        </div>
      </div>

      <div className="auth-form-col">
        <div className="auth-card">
          <div className="auth-brand">
            <Wordmark />
          </div>
          <h1 className="auth-title">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="auth-sub">
            {isRegister ? 'Start a library that is entirely yours.' : 'Sign in to reach your library, playlists and uploads.'}
          </p>

          <form className="auth-form" onSubmit={submit}>
            {error ? <div className="form-error">{error}</div> : null}

            {isRegister ? (
              <>
                <label className="field">
                  <span className="field__label">Display name</span>
                  <input className="input" value={form.displayName} onChange={set('displayName')} autoComplete="name" maxLength={60} placeholder="Alex Rivera" />
                </label>
                <label className="field">
                  <span className="field__label">Username</span>
                  <input className="input" value={form.username} onChange={set('username')} autoComplete="username" required pattern="[a-zA-Z0-9_]{3,24}" placeholder="alexrivera" />
                  <span className="field__hint">3–24 characters. Letters, numbers and underscores.</span>
                </label>
              </>
            ) : null}

            <label className="field">
              <span className="field__label">Email</span>
              <input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="email" required placeholder="you@example.com" />
            </label>

            <label className="field">
              <span className="field__label">Password</span>
              <input
                className="input"
                type="password"
                value={form.password}
                onChange={set('password')}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                minLength={isRegister ? 8 : undefined}
                placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
              />
            </label>

            <button type="submit" className="btn btn--primary btn--lg" disabled={busy} style={{ marginTop: 4, justifyContent: 'space-between' }}>
              <span>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}</span>
              <ArrowRight size={15} />
            </button>
          </form>

          {!isRegister ? (
            <div className="auth-demo">
              <div>
                Demo account · <code>{DEMO.email}</code> · <code>{DEMO.password}</code>
              </div>
              <button type="button" onClick={useDemo}>Use demo</button>
            </div>
          ) : null}

          <div className="auth-switch">
            {isRegister ? (
              <>Already have an account? <Link to="/login" state={location.state}>Sign in</Link></>
            ) : (
              <>New to SONORA? <Link to="/register" state={location.state}>Create an account</Link></>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function NavigateTo({ to }) {
  const navigate = useNavigate();
  useEffect(() => { navigate(to, { replace: true }); }, [navigate, to]);
  return null;
}
