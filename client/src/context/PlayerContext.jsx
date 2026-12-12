import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';
import { useUI } from './UIContext';

const PlayerContext = createContext(null);
const STORAGE_KEY = 'sonora.player.v1';
const VOLUME_KEY = 'sonora.volume';

const shuffleArray = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const slimTrack = (t) => t && ({
  id: t.id, title: t.title, audioUrl: t.audioUrl, coverUrl: t.coverUrl, duration: t.duration,
  artist: t.artist, album: t.album, liked: t.liked, source: t.source, isPreview: t.isPreview, qid: t.qid,
});

export function PlayerProvider({ children }) {
  const { user } = useAuth();
  const { toast, bumpLibrary } = useUI();

  const audioRef = useRef(null);
  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const gainRef = useRef(null);
  const [analyserReady, setAnalyserReady] = useState(0);

  // Restore the last queue synchronously so a reload never wipes saved state.
  const restoredRef = useRef(null);
  if (restoredRef.current === null) {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      restoredRef.current = raw && Array.isArray(raw.queue) ? raw : {};
    } catch { restoredRef.current = {}; }
  }
  const restored = restoredRef.current;
  const restoredQueue = restored.queue || [];
  const restoredIndex = restoredQueue.length
    ? Math.max(0, Math.min(Number.isInteger(restored.index) ? restored.index : 0, restoredQueue.length - 1))
    : -1;
  const restoredTrack = restoredIndex >= 0 ? restoredQueue[restoredIndex] : null;

  const [queue, setQueue] = useState(restoredQueue);
  const [index, setIndex] = useState(restoredIndex);
  const [currentTrack, setCurrentTrack] = useState(restoredTrack);
  const [source, setSource] = useState(restored.source || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(restoredTrack?.duration || 0);
  const [volume, setVolumeState] = useState(() => {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    return Number.isFinite(v) && localStorage.getItem(VOLUME_KEY) !== null ? Math.min(100, Math.max(0, v)) : 80;
  });
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(!!restored.shuffle);
  const [repeat, setRepeat] = useState(['off', 'all', 'one'].includes(restored.repeat) ? restored.repeat : 'off');
  const [error, setError] = useState(null);
  const [prefs, setPrefs] = useState({ autoplay: true, crossfade: false, crossfadeSecs: 4, defaultVolume: 80 });

  const qidRef = useRef(0);
  const autoplayingRef = useRef(false);
  const prefShuffleRef = useRef(null);
  const scrobbledRef = useRef(false);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);

  const live = useRef({});
  live.current = { queue, index, currentTrack, isPlaying, repeat, shuffle, prefs, user, volume, muted };

  const audio = useMemo(() => {
    const a = new Audio();
    a.preload = 'auto';
    a.crossOrigin = 'anonymous';
    return a;
  }, []);

  const applyVolume = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = mutedRef.current ? 0 : Math.min(1, Math.max(0, volumeRef.current / 100));
  }, []);

  useEffect(() => {
    audioRef.current = audio;
    applyVolume();
    return () => { audio.pause(); audio.src = ''; };
  }, [audio, applyVolume]);

  useEffect(() => {
    volumeRef.current = volume;
    localStorage.setItem(VOLUME_KEY, String(volume));
    applyVolume();
  }, [volume, applyVolume]);

  useEffect(() => {
    mutedRef.current = muted;
    applyVolume();
  }, [muted, applyVolume]);

  const ensureAudioGraph = useCallback(() => {
    if (ctxRef.current) {
      if (ctxRef.current.state === 'suspended') ctxRef.current.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      const gain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;
      gain.gain.value = 1;
      src.connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = gain;
      analyserRef.current = analyser;
      setAnalyserReady((v) => v + 1);
    } catch {
      // Visualizer unavailable; element playback continues untouched.
    }
  }, [audio]);

  const loadTrack = useCallback((track, shouldPlay = true) => {
    const el = audioRef.current;
    if (!el) return;
    if (!track?.audioUrl) {
      setError('This track is not available for playback.');
      setIsPlaying(false);
      return;
    }
    setError(null);
    setCurrentTrack(track);
    setPosition(0);
    setDuration(track.duration || 0);
    scrobbledRef.current = false;
    el.src = track.audioUrl;
    el.load();

    if (!shouldPlay) {
      setIsPlaying(false);
      setIsLoading(false);
      return;
    }
    ensureAudioGraph();
    setIsLoading(true);
    if (live.current.prefs.crossfade && gainRef.current && ctxRef.current) {
      const now = ctxRef.current.currentTime;
      const ramp = Math.min(3, Math.max(0.5, live.current.prefs.crossfadeSecs || 2));
      gainRef.current.gain.cancelScheduledValues(now);
      gainRef.current.gain.setValueAtTime(0.001, now);
      gainRef.current.gain.linearRampToValueAtTime(1, now + ramp);
    } else if (gainRef.current && ctxRef.current) {
      gainRef.current.gain.cancelScheduledValues(ctxRef.current.currentTime);
      gainRef.current.gain.setValueAtTime(1, ctxRef.current.currentTime);
    }
    const attempt = el.play();
    if (attempt?.then) {
      attempt.then(() => { setIsPlaying(true); setIsLoading(false); })
        .catch((err) => {
          setIsPlaying(false);
          setIsLoading(false);
          if (err?.name === 'NotAllowedError') setError('Playback was blocked. Press play to start.');
          else if (err?.name !== 'AbortError') setError('Playback could not start for this track.');
        });
    }
  }, [ensureAudioGraph]);

  const seek = useCallback((seconds) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(seconds)) return;
    const d = Number.isFinite(el.duration) ? el.duration : duration;
    el.currentTime = Math.min(Math.max(0, seconds), d || 0);
    setPosition(el.currentTime);
  }, [duration]);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!live.current.currentTrack) {
      if (live.current.queue.length) {
        loadTrack(live.current.queue[0], true);
        setIndex(0);
      }
      return;
    }
    if (el.paused) {
      ensureAudioGraph();
      el.play().then(() => setIsPlaying(true)).catch(() => {
        setError('Playback was blocked. Press play to start.');
        setIsPlaying(false);
      });
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [ensureAudioGraph, loadTrack]);

  const goNext = useCallback((auto = false) => {
    const { queue: q, index: i, repeat: rep, currentTrack: cur } = live.current;
    if (auto && rep === 'one' && cur) {
      const el = audioRef.current;
      if (el) { el.currentTime = 0; el.play().catch(() => {}); }
      return;
    }
    if (!q.length) return;
    if (i + 1 < q.length) {
      const ni = i + 1;
      setIndex(ni);
      loadTrack(q[ni], true);
    } else if (rep === 'all') {
      setIndex(0);
      loadTrack(q[0], true);
    } else if (auto && live.current.prefs.autoplay && cur && !autoplayingRef.current) {
      // Keep the music going: extend the queue with tracks related to the last one.
      autoplayingRef.current = true;
      setIsLoading(true);
      api.song(cur.id)
        .then((d) => {
          const known = new Set(q.map((t) => t.id));
          const extra = (d.related || []).filter((t) => !known.has(t.id));
          if (!extra.length) {
            setIsLoading(false);
            setIsPlaying(false);
            setPosition(cur?.duration || 0);
            return;
          }
          setQueue((prev) => [...prev, ...extra]);
          setIndex(q.length);
          loadTrack(extra[0], true);
        })
        .catch(() => {
          setIsLoading(false);
          setIsPlaying(false);
          setPosition(cur?.duration || 0);
        })
        .finally(() => { autoplayingRef.current = false; });
    } else {
      setIsPlaying(false);
      setPosition(cur?.duration || 0);
      if (!auto) toast('End of queue');
    }
  }, [loadTrack, toast]);

  const goPrev = useCallback(() => {
    const { queue: q, index: i, repeat: rep } = live.current;
    if (position > 3) { seek(0); return; }
    if (i > 0) { setIndex(i - 1); loadTrack(q[i - 1], true); }
    else if (rep === 'all' && q.length) { setIndex(q.length - 1); loadTrack(q[q.length - 1], true); }
    else seek(0);
  }, [loadTrack, position, seek]);

  const playQueue = useCallback((tracks, startIndex = 0, sourceMeta = null) => {
    const list = (tracks || []).filter((t) => t && t.audioUrl).map((t) => {
      qidRef.current += 1;
      return { ...slimTrack(t), qid: `q${qidRef.current}` };
    });
    if (!list.length) { toast('No playable tracks here.', 'error'); return; }
    const start = Math.max(0, Math.min(Number(startIndex) || 0, list.length - 1));
    setQueue(list);
    setIndex(start);
    setSource(sourceMeta);
    setShuffle(false);
    prefShuffleRef.current = null;
    loadTrack(list[start], true);
  }, [loadTrack, toast]);

  const playTrack = useCallback((track, contextTracks = null) => {
    if (!track) return;
    const list = contextTracks && contextTracks.length ? contextTracks : [track];
    const idx = list.findIndex((t) => t.id === track.id);
    playQueue(list, idx >= 0 ? idx : 0, null);
  }, [playQueue]);

  const toggleShuffle = useCallback(() => {
    const { queue: q, index: i, shuffle: sh, currentTrack: cur } = live.current;
    if (!q.length) { setShuffle((s) => !s); return; }
    if (!sh) {
      prefShuffleRef.current = { queue: q, index: i };
      const rest = q.filter((_, idx) => idx !== i);
      const shuffled = [{ ...cur, qid: cur?.qid || `q${++qidRef.current}` }, ...shuffleArray(rest)];
      setQueue(shuffled);
      setIndex(0);
      setShuffle(true);
    } else {
      const saved = prefShuffleRef.current;
      setShuffle(false);
      if (saved) {
        const curId = cur?.qid;
        setQueue(saved.queue);
        const newIdx = saved.queue.findIndex((t) => t.qid === curId);
        setIndex(newIdx >= 0 ? newIdx : saved.index);
        prefShuffleRef.current = null;
      }
    }
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }, []);

  const setVolume = useCallback((v) => {
    const val = Math.min(100, Math.max(0, Math.round(Number(v) || 0)));
    setVolumeState(val);
    if (val > 0 && muted) setMuted(false);
  }, [muted]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const addToQueue = useCallback((track) => {
    if (!track?.audioUrl) { toast('That track cannot be queued.', 'error'); return; }
    qidRef.current += 1;
    const entry = { ...slimTrack(track), qid: `q${qidRef.current}` };
    if (!live.current.currentTrack) {
      setQueue([entry]); setIndex(0); setSource(null); loadTrack(entry, true);
      toast('Playing now');
      return;
    }
    setQueue((q) => [...q, entry]);
    toast(`Added to queue — ${track.title}`);
  }, [loadTrack, toast]);

  const playNext = useCallback((track) => {
    if (!track?.audioUrl) return;
    qidRef.current += 1;
    const entry = { ...slimTrack(track), qid: `q${qidRef.current}` };
    const { queue: q, index: i } = live.current;
    if (!q.length) { setQueue([entry]); setIndex(0); loadTrack(entry, true); return; }
    const at = i + 1;
    const nextQueue = [...q.slice(0, at), entry, ...q.slice(at)];
    setQueue(nextQueue);
    toast('Playing next');
  }, [loadTrack, toast]);

  const removeFromQueue = useCallback((qid) => {
    const { queue: q, index: i } = live.current;
    const qi = q.findIndex((t) => t.qid === qid);
    if (qi < 0) return;
    const nextQueue = q.filter((_, idx) => idx !== qi);
    if (qi < i) { setQueue(nextQueue); setIndex(i - 1); return; }
    if (qi === i) {
      setQueue(nextQueue);
      if (!nextQueue.length) {
        audioRef.current?.pause();
        setCurrentTrack(null); setIndex(-1); setIsPlaying(false); setPosition(0); setDuration(0);
        return;
      }
      const ni = Math.min(qi, nextQueue.length - 1);
      setIndex(ni);
      loadTrack(nextQueue[ni], true);
      return;
    }
    setQueue(nextQueue);
  }, [loadTrack]);

  const moveInQueue = useCallback((from, to) => {
    const { queue: q, currentTrack: cur } = live.current;
    if (from === to || from < 0 || to < 0 || from >= q.length || to >= q.length) return;
    const copy = [...q];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    setQueue(copy);
    if (cur?.qid) {
      const ni = copy.findIndex((t) => t.qid === cur.qid);
      if (ni >= 0) setIndex(ni);
    }
  }, []);

  const clearQueue = useCallback(() => {
    const { currentTrack: cur } = live.current;
    if (cur?.audioUrl) {
      setQueue([{ ...slimTrack(cur), qid: cur.qid || `q${++qidRef.current}` }]);
      setIndex(0);
    } else {
      setQueue([]); setIndex(-1);
    }
    toast('Queue cleared');
  }, [toast]);

  const playFromQueue = useCallback((qid) => {
    const { queue: q } = live.current;
    const qi = q.findIndex((t) => t.qid === qid);
    if (qi < 0) return;
    setIndex(qi);
    loadTrack(q[qi], true);
  }, [loadTrack]);

  const setTrackLiked = useCallback((songId, liked) => {
    setCurrentTrack((t) => (t && t.id === songId ? { ...t, liked } : t));
    setQueue((q) => q.map((t) => (t.id === songId ? { ...t, liked } : t)));
  }, []);

  const toggleLike = useCallback(async (track) => {
    if (!track) return;
    if (!live.current.user) { toast('Sign in to save tracks to your library.', 'error'); return; }
    const nextLiked = !track.liked;
    setTrackLiked(track.id, nextLiked);
    try {
      if (nextLiked) await api.like(track.id); else await api.unlike(track.id);
      bumpLibrary();
      toast(nextLiked ? 'Added to Liked Songs' : 'Removed from Liked Songs');
    } catch (err) {
      setTrackLiked(track.id, !nextLiked);
      toast(err.message || 'Could not update your library', 'error');
    }
  }, [bumpLibrary, setTrackLiked, toast]);

  // ---- audio element events
  useEffect(() => {
    const el = audio;
    const onTime = () => {
      setPosition(el.currentTime || 0);
      if (!scrobbledRef.current && el.currentTime >= 15 && live.current.currentTrack && live.current.user) {
        scrobbledRef.current = true;
        api.history(live.current.currentTrack.id, Math.round(el.currentTime * 1000)).catch(() => {});
      }
    };
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
      setIsLoading(false);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsLoading(true);
    const onPlaying = () => { setIsLoading(false); setIsPlaying(true); };
    const onEnded = () => goNext(true);
    const onError = () => {
      if (!el.src) return;
      setError('This track could not be played. It may be unavailable or in an unsupported format.');
      setIsPlaying(false);
      setIsLoading(false);
    };
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('durationchange', onMeta);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('durationchange', onMeta);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [audio, goNext]);

  // ---- preferences (volume default, crossfade, autoplay)
  useEffect(() => {
    if (!user) return;
    api.preferences().then((d) => {
      setPrefs(d.preferences);
      if (localStorage.getItem(VOLUME_KEY) === null) setVolumeState(d.preferences.defaultVolume);
    }).catch(() => {});
  }, [user]);

  // ---- persistence
  useEffect(() => {
    const payload = {
      queue: queue.map(slimTrack), index, source, shuffle, repeat,
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); } catch { /* quota */ }
  }, [queue, index, source, shuffle, repeat]);

  // Point the audio element at the restored track without starting playback.
  useEffect(() => {
    if (restoredTrack?.audioUrl && audio && !audio.src) {
      audio.src = restoredTrack.audioUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- media session
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist?.name || 'SONORA',
        album: currentTrack.album?.title || '',
        artwork: currentTrack.coverUrl ? [{ src: currentTrack.coverUrl, sizes: '600x600' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => toggle());
      navigator.mediaSession.setActionHandler('pause', () => toggle());
      navigator.mediaSession.setActionHandler('nexttrack', () => goNext(false));
      navigator.mediaSession.setActionHandler('previoustrack', () => goPrev());
      navigator.mediaSession.setActionHandler('seekto', (d) => { if (d.seekTime != null) seek(d.seekTime); });
    } catch { /* unsupported */ }
  }, [currentTrack, toggle, goNext, goPrev, seek]);

  const value = useMemo(() => ({
    queue, index, currentTrack, source, isPlaying, isLoading, position, duration, volume, muted, shuffle, repeat, error, prefs,
    analyser: analyserRef.current, analyserReady,
    playQueue, playTrack, toggle, next: () => goNext(false), prev: goPrev, seek, setVolume, toggleMute,
    toggleShuffle, cycleRepeat, addToQueue, playNext, removeFromQueue, moveInQueue, clearQueue, playFromQueue,
    toggleLike, setTrackLiked, syncPrefs: setPrefs,
  }), [queue, index, currentTrack, source, isPlaying, isLoading, position, duration, volume, muted, shuffle, repeat, error, prefs,
    analyserReady, playQueue, playTrack, toggle, goNext, goPrev, seek, setVolume, toggleMute, toggleShuffle, cycleRepeat,
    addToQueue, playNext, removeFromQueue, moveInQueue, clearQueue, playFromQueue, toggleLike, setTrackLiked]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export const usePlayer = () => {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
};
