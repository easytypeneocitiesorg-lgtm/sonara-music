import { Router } from 'express';
import { db, asyncRoute, notFound, bad } from '../db.js';
import { SONG_SELECT, mapSongs, mapAlbum, mapArtist, PLAYLIST_SELECT } from '../serialize.js';
import { requireAuth } from '../auth.js';
import { hydratePlaylist, withSaved, albumQuery } from './catalog.js';

const router = Router();

router.get('/library', requireAuth, asyncRoute((req, res) => {
  const userId = req.user.id;
  const liked = mapSongs(db.prepare(`
    ${SONG_SELECT} JOIN liked_songs ls ON ls.song_id = s.id
    WHERE ls.user_id = ? ORDER BY ls.created_at DESC
  `).all(userId), userId);

  const savedAlbums = db.prepare(`
    ${albumQuery} JOIN saved_albums sa ON sa.album_id = al.id
    WHERE sa.user_id = ? ORDER BY sa.created_at DESC
  `).all(userId).map(withSaved(userId));

  const followedArtists = db.prepare(`
    SELECT a.* FROM artists a JOIN followed_artists fa ON fa.artist_id = a.id
    WHERE fa.user_id = ? ORDER BY fa.created_at DESC
  `).all(userId).map(mapArtist);

  const playlists = db.prepare(`${PLAYLIST_SELECT} WHERE p.user_id = ? ORDER BY p.updated_at DESC`)
    .all(userId).map(hydratePlaylist);

  const uploads = mapSongs(db.prepare(`
    ${SONG_SELECT} WHERE s.uploaded_by = ? ORDER BY s.created_at DESC
  `).all(userId), userId);

  const recent = mapSongs(db.prepare(`
    ${SONG_SELECT}
    JOIN (SELECT song_id, MAX(played_at) AS mp FROM listening_history WHERE user_id = ? GROUP BY song_id) h
      ON h.song_id = s.id
    ORDER BY h.mp DESC LIMIT 12
  `).all(userId), userId);

  res.json({ liked, savedAlbums, followedArtists, playlists, uploads, recent });
}));

router.get('/liked', requireAuth, asyncRoute((req, res) => {
  const songs = mapSongs(db.prepare(`
    ${SONG_SELECT} JOIN liked_songs ls ON ls.song_id = s.id
    WHERE ls.user_id = ? ORDER BY ls.created_at DESC
  `).all(req.user.id), req.user.id);
  res.json({ songs });
}));

router.put('/likes/:songId', requireAuth, asyncRoute((req, res) => {
  const songId = Number(req.params.songId);
  if (!db.prepare('SELECT 1 FROM songs WHERE id = ?').get(songId)) throw notFound('Song not found');
  db.prepare('INSERT OR IGNORE INTO liked_songs (user_id, song_id) VALUES (?, ?)').run(req.user.id, songId);
  res.json({ liked: true });
}));

router.delete('/likes/:songId', requireAuth, asyncRoute((req, res) => {
  db.prepare('DELETE FROM liked_songs WHERE user_id = ? AND song_id = ?').run(req.user.id, Number(req.params.songId));
  res.json({ liked: false });
}));

router.put('/albums/:albumId/save', requireAuth, asyncRoute((req, res) => {
  const albumId = Number(req.params.albumId);
  if (!db.prepare('SELECT 1 FROM albums WHERE id = ?').get(albumId)) throw notFound('Album not found');
  db.prepare('INSERT OR IGNORE INTO saved_albums (user_id, album_id) VALUES (?, ?)').run(req.user.id, albumId);
  res.json({ saved: true });
}));

router.delete('/albums/:albumId/save', requireAuth, asyncRoute((req, res) => {
  db.prepare('DELETE FROM saved_albums WHERE user_id = ? AND album_id = ?').run(req.user.id, Number(req.params.albumId));
  res.json({ saved: false });
}));

router.put('/artists/:artistId/follow', requireAuth, asyncRoute((req, res) => {
  const artistId = Number(req.params.artistId);
  if (!db.prepare('SELECT 1 FROM artists WHERE id = ?').get(artistId)) throw notFound('Artist not found');
  db.prepare('INSERT OR IGNORE INTO followed_artists (user_id, artist_id) VALUES (?, ?)').run(req.user.id, artistId);
  res.json({ following: true });
}));

router.delete('/artists/:artistId/follow', requireAuth, asyncRoute((req, res) => {
  db.prepare('DELETE FROM followed_artists WHERE user_id = ? AND artist_id = ?').run(req.user.id, Number(req.params.artistId));
  res.json({ following: false });
}));

router.delete('/history', requireAuth, asyncRoute((req, res) => {
  db.prepare('DELETE FROM listening_history WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
}));

router.get('/history', requireAuth, asyncRoute((req, res) => {
  const rows = db.prepare(`
    SELECT lh.played_at AS playedAt, s.id, s.title, s.duration, s.cover_url AS coverUrl,
      a.name AS artistName, a.id AS artistId
    FROM listening_history lh JOIN songs s ON s.id = lh.song_id JOIN artists a ON a.id = s.artist_id
    WHERE lh.user_id = ? ORDER BY lh.played_at DESC LIMIT 50
  `).all(req.user.id);
  res.json({ items: rows });
}));

router.get('/following', requireAuth, asyncRoute((req, res) => {
  const rows = db.prepare(`
    SELECT a.* FROM artists a JOIN followed_artists fa ON fa.artist_id = a.id WHERE fa.user_id = ?
  `).all(req.user.id).map(mapArtist);
  res.json({ artists: rows });
}));

export default router;
