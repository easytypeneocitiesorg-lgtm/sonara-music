import { Router } from 'express';
import { db, asyncRoute, bad, HttpError } from '../db.js';
import {
  hashPassword, verifyPassword, createSession, destroySession, setSessionCookie,
  clearSessionCookie, validateRegistration, cleanText, requireAuth,
} from '../auth.js';

const router = Router();

// Basic in-memory throttling for credential endpoints (per email+IP).
const attempts = new Map();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

function throttle(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.first > WINDOW_MS) {
    attempts.set(key, { count: 1, first: now });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    throw new HttpError(429, 'Too many attempts. Try again in a few minutes.', 'rate_limited');
  }
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.display_name ?? user.displayName,
    bio: user.bio || '',
    avatarUrl: user.avatar_url ?? user.avatarUrl ?? null,
    createdAt: user.created_at ?? user.createdAt,
  };
}

router.post('/register', asyncRoute((req, res) => {
  const email = cleanText(req.body.email, 160).toLowerCase();
  const username = cleanText(req.body.username, 24).toLowerCase();
  const displayName = cleanText(req.body.displayName, 60) || username;
  const password = String(req.body.password || '');

  const errors = validateRegistration({ email, username, password, displayName });
  if (errors.length) throw new HttpError(400, errors[0], 'validation');

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    throw new HttpError(409, 'An account with that email already exists.', 'email_taken');
  }
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    throw new HttpError(409, 'That username is taken.', 'username_taken');
  }

  const info = db.prepare(
    'INSERT INTO users (email, username, password_hash, display_name) VALUES (?, ?, ?, ?)'
  ).run(email, username, hashPassword(password), displayName);

  db.prepare('INSERT INTO user_preferences (user_id) VALUES (?)').run(info.lastInsertRowid);

  const { token, expires } = createSession(info.lastInsertRowid, req.headers['user-agent']);
  setSessionCookie(res, token, expires);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', asyncRoute((req, res) => {
  const email = cleanText(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw bad('Email and password are required.', 'validation');

  throttle(`${req.ip}:${email}`);
  const user = db.prepare('SELECT * FROM users WHERE email = ? OR username = ?').get(email, email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, 'Incorrect email or password.', 'invalid_credentials');
  }
  attempts.delete(`${req.ip}:${email}`);
  const { token, expires } = createSession(user.id, req.headers['user-agent']);
  setSessionCookie(res, token, expires);
  res.json({ user: publicUser(user) });
}));

router.post('/logout', asyncRoute((req, res) => {
  destroySession(req.cookies?.sonora_session);
  clearSessionCookie(res);
  res.json({ ok: true });
}));

router.get('/me', asyncRoute((req, res) => {
  if (!req.user) return res.json({ user: null });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
}));

router.patch('/me', requireAuth, asyncRoute((req, res) => {
  const displayName = cleanText(req.body.displayName, 60);
  const bio = cleanText(req.body.bio, 300);
  if (displayName && displayName.length < 2) throw bad('Display name is too short.', 'validation');
  db.prepare("UPDATE users SET display_name = COALESCE(NULLIF(?, ''), display_name), bio = ?, updated_at = datetime('now') WHERE id = ?")
    .run(displayName, bio, req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
}));

router.post('/me/password', requireAuth, asyncRoute((req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (newPassword.length < 8) throw bad('New password must be at least 8 characters.', 'validation');
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(currentPassword, row.password_hash)) {
    throw new HttpError(401, 'Current password is incorrect.', 'invalid_credentials');
  }
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?")
    .run(hashPassword(newPassword), req.user.id);
  // invalidate every other session for this account
  destroySession(req.cookies?.sonora_session);
  const { token, expires } = createSession(req.user.id, req.headers['user-agent']);
  setSessionCookie(res, token, expires);
  res.json({ ok: true });
}));

export default router;
