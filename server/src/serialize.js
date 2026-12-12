import { db } from './db.js';

/** Shared SQL fragments so every endpoint returns the same song shape. */
export const SONG_SELECT = `
  SELECT s.id, s.title, s.duration, s.audio_url AS audioUrl, s.cover_url AS coverUrl,
         s.genre, s.mood, s.source, s.is_preview AS isPreview, s.is_preview,
         s.provider_id AS providerId, s.track_number AS trackNumber,
         a.id AS artistId, a.name AS artistName,
         al.id AS albumId, al.title AS albumTitle
  FROM songs s
  JOIN artists a ON a.id = s.artist_id
  LEFT JOIN albums al ON al.id = s.album_id
`;

export function mapSong(row, likedSet) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    duration: row.duration,
    audioUrl: row.audioUrl,
    coverUrl: row.coverUrl,
    genre: row.genre,
    mood: row.mood,
    source: row.source,
    isPreview: !!row.isPreview,
    providerId: row.providerId,
    trackNumber: row.trackNumber,
    artist: { id: row.artistId, name: row.artistName },
    album: row.albumId ? { id: row.albumId, title: row.albumTitle } : null,
    liked: likedSet ? likedSet.has(row.id) : undefined,
  };
}

export function likedSongIds(userId) {
  if (!userId) return new Set();
  return new Set(db.prepare('SELECT song_id FROM liked_songs WHERE user_id = ?').all(userId).map((r) => r.song_id));
}

export function mapSongs(rows, userId) {
  const liked = likedSongIds(userId);
  return rows.map((r) => mapSong(r, liked));
}

export function mapArtist(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    imageUrl: row.image_url || row.imageUrl,
    monthlyListeners: row.monthly_listeners ?? row.monthlyListeners ?? 0,
    verified: !!(row.verified ?? 0),
  };
}

export function mapAlbum(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    coverUrl: row.cover_url || row.coverUrl,
    year: row.release_year ?? row.year,
    genre: row.genre,
    description: row.description,
    artist: { id: row.artist_id ?? row.artistId, name: row.artist_name ?? row.artistName },
    saved: row.saved !== undefined ? !!row.saved : undefined,
  };
}

export function mapPlaylist(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    coverUrl: row.cover_url || row.coverUrl,
    isCurated: !!row.is_curated,
    isPublic: !!row.is_public,
    ownerId: row.user_id,
    ownerName: row.owner_name || null,
    trackCount: row.track_count ?? row.trackCount ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const PLAYLIST_SELECT = `
  SELECT p.*, u.display_name AS owner_name,
    (SELECT COUNT(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count
  FROM playlists p
  LEFT JOIN users u ON u.id = p.user_id
`;
