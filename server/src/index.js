import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG, db, migrate, HttpError } from './db.js';
import { optionalAuth, requireAuth } from './auth.js';

import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import playlistRoutes from './routes/playlists.js';
import libraryRoutes from './routes/library.js';
import uploadRoutes from './routes/uploads.js';
import settingsRoutes from './routes/settings.js';
import providerRoutes from './routes/providers.js';

migrate();

const app = express();
app.locals.db = db;
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Optional allowlist for split deployments (for example a static EdgeOne client calling this API).
const configuredOrigins = (process.env.CORS_ORIGIN || '').split(',').map((v) => v.trim()).filter(Boolean);
if (configuredOrigins.length) {
  app.use(cors({ origin: configuredOrigins, credentials: true }));
} else if (CONFIG.env !== 'production') {
  app.use(cors({ origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/], credentials: true }));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());
app.use(optionalAuth);

// Media is served with range support so seeking works in every browser.
const mediaStatic = (dir, maxAge = 'public, max-age=31536000, immutable') =>
  express.static(dir, { maxAge, acceptRanges: true, fallthrough: false, etag: true });

app.use('/media/audio', mediaStatic(path.join(CONFIG.uploadDir, 'audio'), 'public, max-age=86400'));
app.use('/media/artwork', mediaStatic(path.join(CONFIG.uploadDir, 'artwork'), 'public, max-age=86400'));
// Uploaded audio is private to its owner. Serve it only to an authenticated session
// that owns the file, and support range requests so seeking still works.
app.use('/media/uploads', requireAuth, (req, res, next) => {
  const stored = path.basename(req.path);
  const row = db.prepare('SELECT user_id FROM uploads WHERE stored_name = ?').get(stored);
  if (!row) return res.status(404).json({ error: 'Audio not found', code: 'not_found' });
  if (row.user_id !== req.user.id) return res.status(403).json({ error: 'This upload belongs to another account', code: 'forbidden' });
  next();
}, mediaStatic(path.join(CONFIG.uploadDir, 'user-audio'), 'private, max-age=3600'));

app.get('/api/health', (_req, res) => {
  const songs = db.prepare('SELECT COUNT(*) AS c FROM songs').get().c;
  res.json({ ok: true, service: 'sonora', songs, env: CONFIG.env, time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api', playlistRoutes);
app.use('/api', libraryRoutes);
app.use('/api', uploadRoutes);
app.use('/api', settingsRoutes);
app.use('/api', providerRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found', code: 'not_found' }));

// Serve the built client when it exists (production single-process deploy).
if (fs.existsSync(CONFIG.clientDist)) {
  app.use(express.static(CONFIG.clientDist, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/media')) return next();
    res.sendFile(path.join(CONFIG.clientDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.type('text/plain').send('SONORA API is running. Start the client with `npm run dev` or build it with `npm run build`.');
  });
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? `File is too large. Maximum size is ${Math.round(CONFIG.maxUploadBytes / 1024 / 1024)}MB.`
      : err.message;
    return res.status(413).json({ error: msg, code: 'upload_error' });
  }
  if (err?.message?.startsWith('Unsupported audio format')) {
    return res.status(400).json({ error: err.message, code: 'invalid_type' });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large', code: 'too_large' });
  }
  console.error('[sonora] unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong on our side.', code: 'internal' });
});

const server = app.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`SONORA API listening on http://localhost:${CONFIG.port} (${CONFIG.env})`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export default app;
