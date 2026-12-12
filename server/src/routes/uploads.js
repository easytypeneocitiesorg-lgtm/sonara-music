import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseFile } from 'music-metadata';
import { db, asyncRoute, bad, notFound, forbidden, CONFIG } from '../db.js';
import { SONG_SELECT, mapSongs } from '../serialize.js';
import { requireAuth, cleanText } from '../auth.js';

const router = Router();

const USER_AUDIO = path.join(CONFIG.uploadDir, 'user-audio');
const ARTWORK = path.join(CONFIG.uploadDir, 'artwork');
const TEMP = path.join(CONFIG.uploadDir, 'tmp');
fs.mkdirSync(USER_AUDIO, { recursive: true });
fs.mkdirSync(ARTWORK, { recursive: true });
fs.mkdirSync(TEMP, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, TEMP),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: CONFIG.maxUploadBytes, files: 1, fields: 12 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!CONFIG.allowedExtensions.has(ext) || !CONFIG.allowedAudio.has(file.mimetype)) {
      return cb(new Error('Unsupported audio format. Upload MP3, WAV, FLAC, OGG, M4A or AAC.'));
    }
    cb(null, true);
  },
});

/** Verify container signatures instead of trusting the extension or MIME header. */
function hasValidAudioSignature(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(12);
  const read = fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  if (read < 4) return false;
  const ascii = buf.toString('ascii', 0, 4);
  if (ascii.startsWith('ID3')) return true; // mp3 with ID3 tag
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true; // mp3 frame sync
  if (ascii === 'RIFF') return true; // wav
  if (ascii === 'fLaC') return true; // flac
  if (ascii === 'OggS') return true; // ogg
  if (buf.toString('ascii', 4, 8) === 'ftyp') return true; // m4a/mp4
  return false;
}

const clean = (v, max = 120) => cleanText(v, max);

function coverFromPicture(pic, seed) {
  if (!pic) return null;
  const extMap = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
  const ext = extMap[pic.format] || '.jpg';
  const name = `upload-${seed}${ext}`;
  fs.writeFileSync(path.join(ARTWORK, name), Buffer.from(pic.data));
  return `/media/artwork/${name}`;
}

/** Deterministic grayscale cover for uploads without embedded artwork. */
function generatedCover(title, artist, seed) {
  let h = 0;
  for (const ch of `${title}${artist}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hueTone = 190 + (h % 60);
  const rings = Array.from({ length: 12 }, (_, i) => {
    const r = 30 + i * 22 + (h % 9);
    return `<circle cx="300" cy="300" r="${r}" fill="none" stroke="#${(0x55 + ((h >>> i) % 0x66)).toString(16).padStart(2, '0').repeat(3)}" stroke-opacity="${0.25 + (i % 4) * 0.12}" stroke-width="1"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs><radialGradient id="b" cx="35%" cy="25%" r="85%"><stop offset="0%" stop-color="#2a2a2a"/><stop offset="100%" stop-color="#080808"/></radialGradient>
<filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0.05"/></feComponentTransfer></filter></defs>
<rect width="600" height="600" fill="url(#b)"/>${rings}
<circle cx="300" cy="300" r="${20 + (h % 40)}" fill="#D8D8D8" fill-opacity="0.85"/>
<text x="40" y="560" font-family="Helvetica,Arial,sans-serif" font-size="12" letter-spacing="4" fill="#DDD" fill-opacity="0.5">${artist.toUpperCase().slice(0, 26).replace(/[<>&]/g, '')}</text>
<rect width="600" height="600" filter="url(#g)" opacity="0.6"/></svg>`;
  const name = `gen-${seed}.svg`;
  fs.writeFileSync(path.join(ARTWORK, name), svg);
  return `/media/artwork/${name}`;
}

function findOrCreateArtist(name) {
  const existing = db.prepare('SELECT id FROM artists WHERE name = ? COLLATE NOCASE').get(name);
  if (existing) return existing.id;
  return Number(db.prepare('INSERT INTO artists (name, bio) VALUES (?, ?)').run(name, 'Independent artist on SONORA.').lastInsertRowid);
}

function findOrCreateAlbum(title, artistId, genre, coverUrl) {
  const existing = db.prepare('SELECT id, cover_url FROM albums WHERE title = ? COLLATE NOCASE AND artist_id = ?').get(title, artistId);
  if (existing) {
    if (!existing.cover_url && coverUrl) db.prepare('UPDATE albums SET cover_url = ? WHERE id = ?').run(coverUrl, existing.id);
    return existing.id;
  }
  return Number(db.prepare('INSERT INTO albums (title, artist_id, genre, cover_url, release_year) VALUES (?, ?, ?, ?, ?)')
    .run(title, artistId, genre, coverUrl, new Date().getFullYear()).lastInsertRowid);
}

router.post('/uploads', requireAuth, upload.single('audio'), asyncRoute(async (req, res) => {
  if (!req.file) throw bad('Select an audio file to upload.', 'validation');
  const tempPath = req.file.path;
  const cleanup = () => fs.rmSync(tempPath, { force: true });

  try {
    if (!hasValidAudioSignature(tempPath)) {
      cleanup();
      throw bad('That file does not look like valid audio.', 'invalid_audio');
    }

    let metadata = { common: {}, format: {} };
    try {
      metadata = await parseFile(tempPath, { duration: true });
    } catch {
      cleanup();
      throw bad('Could not read audio metadata. The file may be corrupt or unsupported.', 'invalid_audio');
    }

    const duration = Number(metadata.format?.duration || 0);
    if (duration > 60 * 30) {
      cleanup();
      throw bad('Tracks longer than 30 minutes are not supported.', 'too_long');
    }

    const title = clean(req.body.title, 120) || clean(metadata.common?.title, 120) || path.parse(req.file.originalname).name.slice(0, 120);
    const artistName = clean(req.body.artist, 80) || clean(metadata.common?.artist, 80) || req.user.displayName;
    const albumTitle = clean(req.body.album, 120) || clean(metadata.common?.album, 120) || 'Singles';
    const genre = clean(req.body.genre, 40) || clean(metadata.common?.genre?.[0], 40) || 'Unsorted';
    const mood = clean(req.body.mood, 40) || null;

    const ext = path.extname(req.file.originalname).toLowerCase();
    const storedName = `${crypto.randomUUID()}${ext}`;
    const finalPath = path.join(USER_AUDIO, storedName);
    fs.renameSync(tempPath, finalPath);

    const seed = crypto.randomBytes(5).toString('hex');
    const embedded = metadata.common?.picture?.[0];
    let coverUrl = null;
    if (embedded) coverUrl = coverFromPicture(embedded, seed);
    if (!coverUrl) coverUrl = generatedCover(title, artistName, seed);

    const artistId = findOrCreateArtist(artistName);
    const albumId = findOrCreateAlbum(albumTitle, artistId, genre, coverUrl);

    const info = db.prepare(`
      INSERT INTO songs (title, artist_id, album_id, duration, audio_url, cover_url, genre, mood, source, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'upload', ?)
    `).run(title, artistId, albumId, duration, `/media/uploads/${storedName}`, coverUrl, genre, mood, req.user.id);

    db.prepare(`
      INSERT INTO uploads (user_id, song_id, original_name, stored_name, mime_type, size_bytes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.user.id, info.lastInsertRowid, clean(req.file.originalname, 200), storedName, req.file.mimetype, req.file.size);

    const song = mapSongs(db.prepare(`${SONG_SELECT} WHERE s.id = ?`).all(info.lastInsertRowid), req.user.id)[0];
    res.status(201).json({ song });
  } catch (err) {
    cleanup();
    throw err;
  }
}));

router.get('/uploads', requireAuth, asyncRoute((req, res) => {
  const rows = db.prepare(`
    SELECT s.id, s.title, s.duration, s.cover_url AS coverUrl, s.created_at AS createdAt,
           u.size_bytes AS sizeBytes, u.original_name AS originalName, s.genre,
           a.name AS artistName, a.id AS artistId, al.title AS albumTitle, al.id AS albumId
    FROM songs s
    JOIN uploads u ON u.song_id = s.id
    JOIN artists a ON a.id = s.artist_id
    LEFT JOIN albums al ON al.id = s.album_id
    WHERE u.user_id = ? ORDER BY s.created_at DESC
  `).all(req.user.id);
  const totalBytes = rows.reduce((sum, r) => sum + r.sizeBytes, 0);
  res.json({ uploads: rows, totalBytes });
}));

router.delete('/uploads/:songId', requireAuth, asyncRoute((req, res) => {
  const songId = Number(req.params.songId);
  const row = db.prepare('SELECT * FROM songs WHERE id = ?').get(songId);
  if (!row) throw notFound('Upload not found');
  if (row.source !== 'upload') throw bad('Only uploaded tracks can be deleted.', 'invalid_source');
  if (row.uploaded_by !== req.user.id) throw forbidden('You can only delete your own uploads.');
  const uploadRow = db.prepare('SELECT stored_name FROM uploads WHERE song_id = ?').get(songId);
  if (uploadRow) fs.rmSync(path.join(USER_AUDIO, uploadRow.stored_name), { force: true });
  db.prepare('DELETE FROM songs WHERE id = ?').run(songId);
  res.json({ ok: true });
}));

export default router;
