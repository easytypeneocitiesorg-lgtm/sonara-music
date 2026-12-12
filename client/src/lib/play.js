import { useCallback } from 'react';
import { api } from './api';
import { usePlayer } from '../context/PlayerContext';
import { useUI } from '../context/UIContext';

/** Loads an entity's tracks and starts playback, with consistent error handling. */
export function usePlayActions() {
  const player = usePlayer();
  const { toast } = useUI();

  const playPlaylist = useCallback(async (playlist) => {
    try {
      const d = await api.playlist(playlist.id);
      player.playQueue(d.tracks, 0, { type: 'playlist', id: playlist.id, name: playlist.name || playlist.title });
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [player, toast]);

  const playAlbum = useCallback(async (album) => {
    try {
      const d = await api.album(album.id);
      player.playQueue(d.tracks, 0, { type: 'album', id: album.id, name: album.title });
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [player, toast]);

  const playArtist = useCallback(async (artist) => {
    try {
      const d = await api.artist(artist.id);
      player.playQueue(d.topTracks, 0, { type: 'artist', id: artist.id, name: artist.name });
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [player, toast]);

  return { playPlaylist, playAlbum, playArtist };
}

export function isSourcePlaying(player, type, id) {
  return player.isPlaying && player.source?.type === type && player.source?.id === id;
}

export function useDocumentTitle(title) {
  if (typeof document !== 'undefined') {
    document.title = title ? `${title} · SONORA` : 'SONORA';
  }
}
