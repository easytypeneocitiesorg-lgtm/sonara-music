import { Router } from 'express';
import { db, asyncRoute, notFound, bad, forbidden } from '../db.js';
import { SONG_SELECT, mapSongs, mapPlaylist, PLAYLIST_SELECT } from '../serialize.js';
import { requireAuth, cleanText } from '../auth.js';
import { hydratePlaylist } from './catalog.js';

const router = Router();

function loadPlaylist(id, userId) {
  const row = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(id);
  if (!row) throw notFound('Playlist not found');
  if (!row.is_curated && row.user_id !== userId) throw forbidden('This playlist is private.');
  return row;
}

function assertOwner(row, userId) {
  if (row.is_curated && !row.user_id) throw forbidden('Curated playlists cannot be modified.');
  if (row.user_id !== userId) throw forbidden('You do not own this playlist.');
}

router.get('/playlists', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const mine = userId
    ? db.prepare(`${PLAYLIST_SELECT} WHERE p.user_id = ? ORDER BY p.updated_at DESC`).all(userId).map(hydratePlaylist)
    : [];
  const curated = db.prepare(`${PLAYLIST_SELECT} WHERE p.is_curated = 1 ORDER BY p.id`).all().map(hydratePlaylist);
  res.json({ mine, curated });
}));

router.get('/playlists/:id', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const row = loadPlaylist(Number(req.params.id), userId);
  const playlist = hydratePlaylist(row);
  playlist.isOwner = userId ? row.user_id === userId : false;
  const tracks = mapSongs(db.prepare(`
    ${SONG_SELECT} JOIN playlist_tracks pt ON pt.song_id = s.id
    WHERE pt.playlist_id = ? ORDER BY pt.position ASC
  `).all(playlist.id), userId);
  res.json({ playlist, tracks });
}));

router.post('/playlists', requireAuth, asyncRoute((req, res) => {
  const name = cleanText(req.body.name, 80);
  const description = cleanText(req.body.description, 300);
  if (!name) throw bad('Playlist name is required.', 'validation');
  const count = db.prepare('SELECT COUNT(*) AS c FROM playlists WHERE user_id = ?').get(req.user.id).c;
  if (count >= 200) throw bad('Playlist limit reached.', 'limit');
  const info = db.prepare('INSERT INTO playlists (user_id, name, description) VALUES (?, ?, ?)')
    .run(req.user.id, name, description);
  const row = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(info.lastInsertRowid);
  res.status(201).json({ playlist: hydratePlaylist(row) });
}));

router.patch('/playlists/:id', requireAuth, asyncRoute((req, res) => {
  const row = loadPlaylist(Number(req.params.id), req.user.id);
  assertOwner(row, req.user.id);
  const name = cleanText(req.body.name, 80);
  const description = req.body.description !== undefined ? cleanText(req.body.description, 300) : undefined;
  if (name !== undefined && !name) throw bad('Playlist name cannot be empty.', 'validation');
  db.prepare(`UPDATE playlists SET name = COALESCE(?, name), description = COALESCE(?, description), updated_at = datetime('now') WHERE id = ?`)
    .run(name || null, description === undefined ? null : description, row.id);
  const updated = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(row.id);
  res.json({ playlist: hydratePlaylist(updated) });
}));

router.delete('/playlists/:id', requireAuth, asyncRoute((req, res) => {
  const row = loadPlaylist(Number(req.params.id), req.user.id);
  assertOwner(row, req.user.id);
  db.prepare('DELETE FROM playlists WHERE id = ?').run(row.id);
  res.json({ ok: true });
}));

router.post('/playlists/:id/tracks', requireAuth, asyncRoute((req, res) => {
  const row = loadPlaylist(Number(req.params.id), req.user.id);
  assertOwner(row, req.user.id);
  const songId = Number(req.body.songId);
  if (!db.prepare('SELECT 1 FROM songs WHERE id = ?').get(songId)) throw notFound('Song not found');
  const existing = db.prepare('SELECT 1 FROM playlist_tracks WHERE playlist_id = ? AND song_id = ?').get(row.id, songId);
  if (existing) throw bad('That song is already in this playlist.', 'duplicate');
  const next = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS p FROM playlist_tracks WHERE playlist_id = ?').get(row.id).p;
  db.prepare('INSERT INTO playlist_tracks (playlist_id, song_id, position) VALUES (?, ?, ?)').run(row.id, songId, next);
  db.prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?").run(row.id);
  const count = db.prepare('SELECT COUNT(*) AS c FROM playlist_tracks WHERE playlist_id = ?').get(row.id).c;
  res.status(201).json({ ok: true, trackCount: count });
}));

router.delete('/playlists/:id/tracks/:songId', requireAuth, asyncRoute((req, res) => {
  const row = loadPlaylist(Number(req.params.id), req.user.id);
  assertOwner(row, req.user.id);
  const songId = Number(req.params.songId);
  const info = db.prepare('DELETE FROM playlist_tracks WHERE playlist_id = ? AND song_id = ?').run(row.id, songId);
  if (!info.changes) throw notFound('Song is not in this playlist');
  // compact positions
  const remaining = db.prepare('SELECT song_id FROM playlist_tracks WHERE playlist_id = ? ORDER BY position').all(row.id);
  const update = db.prepare('UPDATE playlist_tracks SET position = ? WHERE playlist_id = ? AND song_id = ?');
  remaining.forEach((r, i) => update.run(i, row.id, r.song_id));
  db.prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?").run(row.id);
  res.json({ ok: true });
}));

router.put('/playlists/:id/tracks', requireAuth, asyncRoute((req, res) => {
  const row = loadPlaylist(Number(req.params.id), req.user.id);
  assertOwner(row, req.user.id);
  const order = Array.isArray(req.body.songIds) ? req.body.songIds.map(Number) : null;
  if (!order) throw bad('songIds array is required.', 'validation');
  const current = db.prepare('SELECT song_id FROM playlist_tracks WHERE playlist_id = ?').all(row.id).map((r) => r.song_id);
  if (current.length !== order.length || new Set(order).size !== order.length || !order.every((id) => current.includes(id))) {
    throw bad('Reorder payload must contain each track exactly once.', 'validation');
  }
  const update = db.prepare('UPDATE playlist_tracks SET position = ? WHERE playlist_id = ? AND song_id = ?');
  const run = db.transaction(() => order.forEach((id, i) => update.run(i, row.id, id)));
  run();
  db.prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?").run(row.id);
  res.json({ ok: true });
}));

export default router;
