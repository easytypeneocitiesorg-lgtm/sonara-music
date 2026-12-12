import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { db, asyncRoute, bad, CONFIG } from '../db.js';
import { requireAuth, verifyPassword } from '../auth.js';

const router = Router();

function prefsFor(userId) {
  let row = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(userId);
  if (!row) {
    db.prepare('INSERT INTO user_preferences (user_id) VALUES (?)').run(userId);
    row = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(userId);
  }
  return {
    autoplay: !!row.autoplay,
    crossfade: !!row.crossfade,
    crossfadeSecs: row.crossfade_secs,
    defaultVolume: row.default_volume,
    audioQuality: row.audio_quality,
    theme: row.theme,
    showVisualizer: !!row.show_visualizer,
  };
}

router.get('/preferences', requireAuth, asyncRoute((req, res) => {
  res.json({ preferences: prefsFor(req.user.id) });
}));

router.patch('/preferences', requireAuth, asyncRoute((req, res) => {
  const current = prefsFor(req.user.id);
  const b = req.body || {};
  const next = {
    autoplay: b.autoplay === undefined ? current.autoplay : !!b.autoplay,
    crossfade: b.crossfade === undefined ? current.crossfade : !!b.crossfade,
    crossfadeSecs: b.crossfadeSecs === undefined ? current.crossfadeSecs : Math.max(1, Math.min(12, Number(b.crossfadeSecs) || 4)),
    defaultVolume: b.defaultVolume === undefined ? current.defaultVolume : Math.max(0, Math.min(100, Number(b.defaultVolume) || 0)),
    audioQuality: ['standard', 'high', 'lossless'].includes(b.audioQuality) ? b.audioQuality : current.audioQuality,
    theme: ['obsidian', 'graphite', 'porcelain'].includes(b.theme) ? b.theme : current.theme,
    showVisualizer: b.showVisualizer === undefined ? current.showVisualizer : !!b.showVisualizer,
  };
  db.prepare(`
    UPDATE user_preferences SET autoplay=?, crossfade=?, crossfade_secs=?, default_volume=?, audio_quality=?, theme=?, show_visualizer=?, updated_at=datetime('now')
    WHERE user_id=?
  `).run(next.autoplay ? 1 : 0, next.crossfade ? 1 : 0, next.crossfadeSecs, next.defaultVolume, next.audioQuality, next.theme, next.showVisualizer ? 1 : 0, req.user.id);
  res.json({ preferences: prefsFor(req.user.id) });
}));

function dirSize(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(p);
    else {
      try { total += fs.statSync(p).size; } catch { /* ignore */ }
    }
  }
  return total;
}

router.get('/storage', requireAuth, asyncRoute((req, res) => {
  const uploads = db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(SUM(size_bytes), 0) AS bytes
    FROM uploads WHERE user_id = ?
  `).get(req.user.id);
  const counts = {
    playlists: db.prepare('SELECT COUNT(*) AS c FROM playlists WHERE user_id = ?').get(req.user.id).c,
    likedSongs: db.prepare('SELECT COUNT(*) AS c FROM liked_songs WHERE user_id = ?').get(req.user.id).c,
    savedAlbums: db.prepare('SELECT COUNT(*) AS c FROM saved_albums WHERE user_id = ?').get(req.user.id).c,
    followedArtists: db.prepare('SELECT COUNT(*) AS c FROM followed_artists WHERE user_id = ?').get(req.user.id).c,
  };
  res.json({
    storage: {
      uploadCount: uploads.count,
      uploadBytes: uploads.bytes,
      quotaBytes: 2 * 1024 * 1024 * 1024,
      libraryBytes: dirSize(path.join(CONFIG.uploadDir, 'audio')),
      databaseBytes: fs.existsSync(CONFIG.dbPath) ? fs.statSync(CONFIG.dbPath).size : 0,
    },
    counts,
  });
}));

router.delete('/account', requireAuth, asyncRoute((req, res) => {
  const password = String(req.body?.password || '');
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(password, row.password_hash)) throw bad('Password is incorrect.', 'invalid_credentials');
  const files = db.prepare('SELECT stored_name FROM uploads WHERE user_id = ?').all(req.user.id);
  for (const f of files) fs.rmSync(path.join(CONFIG.uploadDir, 'user-audio', f.stored_name), { force: true });
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  res.clearCookie('sonora_session', { path: '/' });
  res.json({ ok: true });
}));

export default router;
