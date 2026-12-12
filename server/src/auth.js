import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, CONFIG, unauthorized, bad } from './db.js';

const COOKIE_NAME = 'sonora_session';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export function hashPassword(password) {
  return bcrypt.hashSync(password, 12);
}

export function verifyPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

export function createSession(userId, userAgent = '') {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + CONFIG.sessionDays * 86400_000).toISOString();
  db.prepare('INSERT INTO sessions (token_hash, user_id, user_agent, expires_at) VALUES (?, ?, ?, ?)')
    .run(hashToken(token), userId, String(userAgent).slice(0, 250), expires);
  // housekeeping: drop expired sessions
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  return { token, expires };
}

export function destroySession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

const cookieOptions = () => {
  const sameSite = process.env.COOKIE_SAMESITE || 'lax';
  return {
    httpOnly: true,
    sameSite,
    secure: sameSite === 'none' || (CONFIG.env === 'production' && process.env.COOKIE_SECURE !== 'false'),
    path: '/',
  };
};

export function setSessionCookie(res, token, expires) {
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    expires: new Date(expires),
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

export function getUserFromRequest(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  const row = db.prepare(`
    SELECT s.token_hash, s.expires_at, u.id, u.email, u.username, u.display_name, u.bio, u.avatar_url, u.created_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hashToken(token));
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.token_hash);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  };
}

/** Attaches req.user when a valid session exists; never blocks. */
export function optionalAuth(req, _res, next) {
  req.user = getUserFromRequest(req);
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

/* -------------------------------- validation ------------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateRegistration({ email, username, password, displayName }) {
  const errors = [];
  if (!email || !EMAIL_RE.test(String(email).trim())) errors.push('Enter a valid email address.');
  if (!username || !/^[a-zA-Z0-9_]{3,24}$/.test(String(username).trim())) {
    errors.push('Username must be 3–24 characters using letters, numbers or underscores.');
  }
  if (!password || String(password).length < 8 || String(password).length > 128) {
    errors.push('Password must be between 8 and 128 characters.');
  }
  if (displayName && String(displayName).trim().length > 60) errors.push('Display name is too long.');
  return errors;
}

export function cleanText(value, max = 500) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

export function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw bad(`Missing required field${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}`, 'validation');
}

export { COOKIE_NAME };
