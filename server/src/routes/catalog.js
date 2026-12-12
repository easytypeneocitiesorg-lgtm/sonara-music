import { Router } from 'express';
import { db, asyncRoute, notFound, bad, forbidden } from '../db.js';
import {
  SONG_SELECT, mapSong, mapSongs, mapAlbum, mapArtist, mapPlaylist, PLAYLIST_SELECT, likedSongIds,
} from '../serialize.js';
import { requireAuth } from '../auth.js';

const router = Router();

/* -------------------------------- helpers --------------------------------- */

const playlistCovers = (id) => db.prepare(`
  SELECT s.cover_url AS c FROM playlist_tracks pt JOIN songs s ON s.id = pt.song_id
  WHERE pt.playlist_id = ? ORDER BY pt.position LIMIT 4
`).all(id).map((r) => r.c).filter(Boolean);

function hydratePlaylist(row) {
  const p = mapPlaylist(row);
  return { ...p, coverUrls: p.coverUrl ? [p.coverUrl] : playlistCovers(p.id) };
}

const albumQuery = `
  SELECT al.*, ar.name AS artist_name,
    (SELECT COUNT(*) FROM listening_history lh JOIN songs s ON s.id = lh.song_id WHERE s.album_id = al.id) AS plays
  FROM albums al JOIN artists ar ON ar.id = al.artist_id
`;

const withSaved = (userId) => (row) => {
  const album = mapAlbum(row);
  album.saved = userId
    ? !!db.prepare('SELECT 1 FROM saved_albums WHERE user_id = ? AND album_id = ?').get(userId, album.id)
    : undefined;
  album.trackCount = db.prepare('SELECT COUNT(*) AS c FROM songs WHERE album_id = ?').get(album.id).c;
  return album;
};

function recentlyPlayed(userId, limit = 10) {
  if (!userId) return [];
  const rows = db.prepare(`
    ${SONG_SELECT}
    JOIN (SELECT song_id, MAX(played_at) AS mp FROM listening_history WHERE user_id = ? GROUP BY song_id) h
      ON h.song_id = s.id
    ORDER BY h.mp DESC LIMIT ?
  `).all(userId, limit);
  return mapSongs(rows, userId);
}

function popularSongs(userId, limit = 10) {
  const rows = db.prepare(`
    ${SONG_SELECT}
    ORDER BY (SELECT COUNT(*) FROM listening_history lh WHERE lh.song_id = s.id) DESC, s.id ASC
    LIMIT ?
  `).all(limit);
  return mapSongs(rows, userId);
}

function songDetail(id, userId) {
  const row = db.prepare(`${SONG_SELECT} WHERE s.id = ?`).get(id);
  if (!row) return null;
  return mapSong(row, likedSongIds(userId));
}

/* ---------------------------------- home ---------------------------------- */

router.get('/home', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  let recent = recentlyPlayed(userId, 8);
  if (!recent.length) recent = popularSongs(userId, 8);

  const madeForYou = db.prepare(`${PLAYLIST_SELECT} WHERE p.is_curated = 1 ORDER BY p.id ASC LIMIT 4`).all().map(hydratePlaylist);

  const popularReleases = db.prepare(`${albumQuery} ORDER BY plays DESC, al.release_year DESC LIMIT 6`).all()
    .map(withSaved(userId));

  const newReleases = db.prepare(`${albumQuery} ORDER BY al.release_year DESC, al.id DESC LIMIT 6`).all()
    .map(withSaved(userId));

  const artists = db.prepare(`
    SELECT a.*, (SELECT COUNT(*) FROM listening_history lh JOIN songs s ON s.id = lh.song_id WHERE s.artist_id = a.id) AS plays
    FROM artists a ORDER BY a.monthly_listeners DESC LIMIT 6
  `).all().map(mapArtist);

  const suggested = db.prepare(`${PLAYLIST_SELECT} WHERE p.is_curated = 1 ORDER BY p.id DESC LIMIT 4`).all().map(hydratePlaylist);

  const discoveries = userId
    ? db.prepare(`
        ${SONG_SELECT}
        WHERE s.id NOT IN (SELECT song_id FROM listening_history WHERE user_id = ?)
        ORDER BY RANDOM() LIMIT 8
      `).all(userId)
    : db.prepare(`${SONG_SELECT} ORDER BY RANDOM() LIMIT 8`).all();

  res.json({
    greeting,
    recent,
    madeForYou,
    popularReleases,
    newReleases,
    artists,
    suggestedPlaylists: suggested,
    discoveries: mapSongs(discoveries, userId),
  });
}));

/* --------------------------------- explore -------------------------------- */

router.get('/explore', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const genres = db.prepare('SELECT genre AS name, COUNT(*) AS count FROM songs WHERE genre IS NOT NULL GROUP BY genre ORDER BY count DESC').all();
  const moods = db.prepare('SELECT mood AS name, COUNT(*) AS count FROM songs WHERE mood IS NOT NULL GROUP BY mood ORDER BY count DESC').all();

  const featured = db.prepare(`${albumQuery} ORDER BY plays DESC LIMIT 6`).all().map(withSaved(userId));
  const newReleases = db.prepare(`${albumQuery} ORDER BY al.release_year DESC, al.id DESC LIMIT 8`).all().map(withSaved(userId));
  const artists = db.prepare('SELECT * FROM artists ORDER BY monthly_listeners DESC LIMIT 8').all().map(mapArtist);
  const trending = db.prepare(`
    ${SONG_SELECT}
    ORDER BY (SELECT COUNT(*) FROM listening_history lh WHERE lh.song_id = s.id) DESC, s.id ASC LIMIT 10
  `).all();
  const playlists = db.prepare(`${PLAYLIST_SELECT} WHERE p.is_curated = 1 ORDER BY p.id ASC`).all().map(hydratePlaylist);

  res.json({
    genres,
    moods,
    featured,
    newReleases,
    artists,
    trending: mapSongs(trending, userId),
    playlists,
  });
}));


/* --------------------------------- browse --------------------------------- */

router.get('/browse', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const genre = String(req.query.genre || '').slice(0, 60);
  const mood = String(req.query.mood || '').slice(0, 60);
  if (!genre && !mood) throw bad('Provide a genre or mood to browse.', 'validation');
  const clauses = [];
  const params = [];
  if (genre) { clauses.push('s.genre = ?'); params.push(genre); }
  if (mood) { clauses.push('s.mood = ?'); params.push(mood); }
  const rows = db.prepare(`${SONG_SELECT} WHERE ${clauses.join(' AND ')} ORDER BY s.title`).all(...params);
  res.json({ title: genre || mood, songs: mapSongs(rows, userId) });
}));

/* ---------------------------------- search -------------------------------- */

const likePattern = (q) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

router.get('/search', asyncRoute((req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const type = String(req.query.type || 'all');
  if (q.length < 1) return res.json({ query: q, songs: [], artists: [], albums: [], playlists: [] });

  const userId = req.user?.id || null;
  const pat = likePattern(q);
  const out = { query: q, songs: [], artists: [], albums: [], playlists: [] };

  if (type === 'all' || type === 'songs') {
    out.songs = mapSongs(db.prepare(`
      ${SONG_SELECT}
      WHERE s.title LIKE ? ESCAPE '\\' OR a.name LIKE ? ESCAPE '\\' OR al.title LIKE ? ESCAPE '\\'
      ORDER BY CASE WHEN s.title LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, s.title LIMIT 20
    `).all(pat, pat, pat, `${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`), userId);
  }
  if (type === 'all' || type === 'artists') {
    out.artists = db.prepare('SELECT * FROM artists WHERE name LIKE ? ESCAPE \'\\\' ORDER BY monthly_listeners DESC LIMIT 12')
      .all(pat).map(mapArtist);
  }
  if (type === 'all' || type === 'albums') {
    out.albums = db.prepare(`${albumQuery} WHERE al.title LIKE ? ESCAPE '\\' OR ar.name LIKE ? ESCAPE '\\' ORDER BY al.release_year DESC LIMIT 12`)
      .all(pat, pat).map(withSaved(userId));
  }
  if (type === 'all' || type === 'playlists') {
    out.playlists = db.prepare(`${PLAYLIST_SELECT} WHERE (p.is_curated = 1 OR p.user_id = ?) AND p.name LIKE ? ESCAPE '\\' ORDER BY p.is_curated DESC LIMIT 12`)
      .all(userId || 0, pat).map(hydratePlaylist);
  }
  res.json(out);
}));

router.get('/search/suggestions', asyncRoute((req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (!q) return res.json({ suggestions: [] });
  const pat = likePattern(q);
  const rows = [
    ...db.prepare('SELECT title AS label, \'song\' AS type, id FROM songs WHERE title LIKE ? ESCAPE \'\\\' LIMIT 4').all(pat),
    ...db.prepare('SELECT name AS label, \'artist\' AS type, id FROM artists WHERE name LIKE ? ESCAPE \'\\\' LIMIT 3').all(pat),
    ...db.prepare('SELECT title AS label, \'album\' AS type, id FROM albums WHERE title LIKE ? ESCAPE \'\\\' LIMIT 3').all(pat),
  ];
  res.json({ suggestions: rows });
}));

router.get('/search/history', requireAuth, asyncRoute((req, res) => {
  const rows = db.prepare('SELECT DISTINCT query FROM search_history WHERE user_id = ? ORDER BY MAX(created_at) DESC LIMIT 8')
    .all(req.user.id).map((r) => r.query);
  res.json({ history: rows });
}));

router.post('/search/history', requireAuth, asyncRoute((req, res) => {
  const q = String(req.body.query || '').trim().slice(0, 80);
  if (q.length < 2) return res.json({ ok: true });
  db.prepare('DELETE FROM search_history WHERE user_id = ? AND query = ?').run(req.user.id, q);
  db.prepare('INSERT INTO search_history (user_id, query) VALUES (?, ?)').run(req.user.id, q);
  db.prepare('DELETE FROM search_history WHERE user_id = ? AND id NOT IN (SELECT id FROM search_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 20)')
    .run(req.user.id, req.user.id);
  res.json({ ok: true });
}));

router.delete('/search/history', requireAuth, asyncRoute((req, res) => {
  db.prepare('DELETE FROM search_history WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
}));

/* ---------------------------------- songs --------------------------------- */

router.get('/songs/:id', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const song = songDetail(Number(req.params.id), userId);
  if (!song) throw notFound('Song not found');
  const album = song.album ? db.prepare(`${albumQuery} WHERE al.id = ?`).get(song.album.id) : null;
  const related = db.prepare(`
    ${SONG_SELECT}
    WHERE s.genre = (SELECT genre FROM songs WHERE id = ?) AND s.id != ? ORDER BY RANDOM() LIMIT 6
  `).all(Number(req.params.id), Number(req.params.id));
  res.json({
    song,
    album: album ? withSaved(userId)(album) : null,
    related: mapSongs(related, userId),
    hasLyrics: !!db.prepare('SELECT 1 FROM lyrics WHERE song_id = ?').get(song.id),
  });
}));

const parseLrc = (text) => {
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    const content = raw.replace(/\[[^\]]*\]/g, '').trim();
    if (!stamps.length) continue;
    for (const s of stamps) {
      const ms = (Number(s[1]) * 60 + Number(s[2])) * 1000 + Number((s[3] || '0').padEnd(3, '0').slice(0, 3));
      if (content) lines.push({ time: ms / 1000, text: content });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
};

router.get('/songs/:id/lyrics', asyncRoute((req, res) => {
  const row = db.prepare('SELECT content, synced, source FROM lyrics WHERE song_id = ?').get(Number(req.params.id));
  if (!row) return res.json({ lyrics: null });
  res.json({ lyrics: { synced: !!row.synced, source: row.source, lines: JSON.parse(row.content) } });
}));

router.post('/songs/:id/lyrics', requireAuth, asyncRoute((req, res) => {
  const songId = Number(req.params.id);
  const song = db.prepare('SELECT uploaded_by FROM songs WHERE id = ?').get(songId);
  if (!song) throw notFound('Song not found');
  if (song.uploaded_by !== req.user.id) throw forbidden('You can only add lyrics to your own uploads.');
  const lines = parseLrc(req.body.lrc || '');
  if (!lines.length) throw bad('No timestamped lyric lines found. Use LRC format, e.g. [00:12.40] line.', 'validation');
  db.prepare(`
    INSERT INTO lyrics (song_id, source, synced, content, updated_at) VALUES (?, 'user', 1, ?, datetime('now'))
    ON CONFLICT(song_id) DO UPDATE SET content = excluded.content, synced = 1, source = 'user', updated_at = datetime('now')
  `).run(songId, JSON.stringify(lines));
  res.json({ ok: true, count: lines.length });
}));

/* --------------------------------- albums --------------------------------- */

router.get('/albums/:id', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const row = db.prepare(`${albumQuery} WHERE al.id = ?`).get(Number(req.params.id));
  if (!row) throw notFound('Album not found');
  const album = withSaved(userId)(row);
  const tracks = mapSongs(db.prepare(`${SONG_SELECT} WHERE s.album_id = ? ORDER BY s.track_number ASC`).all(album.id), userId);
  const more = db.prepare(`${albumQuery} WHERE al.artist_id = ? AND al.id != ? LIMIT 4`).all(row.artist_id, album.id).map(withSaved(userId));
  res.json({ album, tracks, more });
}));

/* --------------------------------- artists -------------------------------- */

router.get('/artists/:id', asyncRoute((req, res) => {
  const userId = req.user?.id || null;
  const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(Number(req.params.id));
  if (!row) throw notFound('Artist not found');
  const artist = mapArtist(row);
  artist.followed = userId
    ? !!db.prepare('SELECT 1 FROM followed_artists WHERE user_id = ? AND artist_id = ?').get(userId, artist.id)
    : undefined;
  artist.followers = 12000 + row.id * 3173;

  const top = mapSongs(db.prepare(`
    ${SONG_SELECT} WHERE s.artist_id = ?
    ORDER BY (SELECT COUNT(*) FROM listening_history lh WHERE lh.song_id = s.id) DESC, s.id ASC LIMIT 8
  `).all(artist.id), userId);

  const albums = db.prepare(`${albumQuery} WHERE al.artist_id = ? ORDER BY al.release_year DESC`).all(artist.id).map(withSaved(userId));
  const related = db.prepare(`
    SELECT * FROM artists WHERE id != ? AND id IN (
      SELECT s.artist_id FROM songs s WHERE s.genre IN (SELECT genre FROM songs WHERE artist_id = ?)
    ) LIMIT 5
  `).all(artist.id, artist.id).map(mapArtist);

  res.json({ artist, topTracks: top, albums, related });
}));

/* -------------------------------- listening ------------------------------- */

router.post('/history', requireAuth, asyncRoute((req, res) => {
  const songId = Number(req.body.songId);
  const msPlayed = Math.max(0, Math.min(Number(req.body.msPlayed) || 0, 3600_000));
  if (!db.prepare('SELECT 1 FROM songs WHERE id = ?').get(songId)) throw notFound('Song not found');
  db.prepare('INSERT INTO listening_history (user_id, song_id, ms_played) VALUES (?, ?, ?)').run(req.user.id, songId, Math.round(msPlayed));
  res.json({ ok: true });
}));

router.get('/recent', asyncRoute((req, res) => {
  res.json({ items: recentlyPlayed(req.user?.id, 20) });
}));

export default router;
export { hydratePlaylist, withSaved, albumQuery, songDetail };
