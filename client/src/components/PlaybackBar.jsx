import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1,
  Volume2, Volume1, VolumeX, Heart, ListMusic, Maximize2, Loader2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useUI } from '../context/UIContext';
import { formatTime } from '../lib/api';
import { CoverArt } from './ui';

export default function PlaybackBar() {
  const player = usePlayer();
  const { openNowPlaying } = useUI();
  const [scrub, setScrub] = useState(null);

  const {
    currentTrack, isPlaying, isLoading, position, duration, volume, muted,
    shuffle, repeat, error,
  } = player;

  const pct = duration > 0 ? Math.min(100, ((scrub ?? position) / duration) * 100) : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 45 ? Volume1 : Volume2;
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;

  return (
    <footer className="player" aria-label="Playback controls">
      <div className="player__left">
        <button
          type="button"
          className="player__art"
          onClick={() => openNowPlaying('visualizer')}
          aria-label="Open now playing"
          style={{ cursor: currentTrack ? 'pointer' : 'default' }}
        >
          {currentTrack?.coverUrl
            ? <CoverArt src={currentTrack.coverUrl} alt="" fallbackSize={18} />
            : <span className="player__art--empty"><ListMusic size={18} /></span>}
        </button>
        <div className="player__info" style={{ minWidth: 0 }}>
          {currentTrack ? (
            <>
              <button type="button" className="player__title" onClick={() => openNowPlaying('visualizer')} title={currentTrack.title}>
                {currentTrack.title}
              </button>
              <div className="player__artist">
                <Link to={`/artist/${currentTrack.artist?.id}`}>{currentTrack.artist?.name}</Link>
              </div>
              {error ? <div className="player__error" title={error}>{error}</div> : null}
            </>
          ) : (
            <>
              <div className="player__title" style={{ color: 'var(--muted)' }}>Nothing playing</div>
              <div className="player__artist">Choose a track to begin</div>
            </>
          )}
        </div>
        <button
          type="button"
          className={`icon-btn player__like${currentTrack?.liked ? ' liked' : ''}`}
          onClick={() => player.toggleLike(currentTrack)}
          disabled={!currentTrack}
          aria-label={currentTrack?.liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
        >
          <Heart size={15} fill={currentTrack?.liked ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="player__center">
        <div className="player__controls">
          <button
            type="button"
            className={`icon-btn${shuffle ? ' is-active' : ''}`}
            onClick={player.toggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            title={shuffle ? 'Shuffle on' : 'Shuffle'}
          >
            <Shuffle size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={player.prev} aria-label="Previous track">
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button type="button" className="player__play" onClick={player.toggle} aria-label={isPlaying ? 'Pause' : 'Play'} disabled={!currentTrack}>
            {isLoading ? <Loader2 size={15} className="spin" style={{ animation: 'spin 0.8s linear infinite' }} /> : isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" style={{ marginLeft: 1 }} />}
          </button>
          <button type="button" className="icon-btn" onClick={player.next} aria-label="Next track">
            <SkipForward size={17} fill="currentColor" />
          </button>
          <button
            type="button"
            className={`icon-btn${repeat !== 'off' ? ' is-active' : ''}`}
            onClick={player.cycleRepeat}
            aria-label={`Repeat ${repeat}`}
            title={repeat === 'off' ? 'Repeat off' : repeat === 'all' ? 'Repeat queue' : 'Repeat track'}
          >
            <RepeatIcon size={15} />
          </button>
        </div>

        <div className="player__progress">
          <span className="player__time">{formatTime(scrub ?? position)}</span>
          <input
            type="range"
            className="range"
            min="0"
            max={Math.max(0, duration || 0)}
            step="0.1"
            value={Math.min(scrub ?? position, duration || 0)}
            style={{ '--fill': `${pct}%` }}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (scrub !== null) setScrub(v); else player.seek(v);
            }}
            onPointerDown={() => setScrub(position)}
            onPointerUp={(e) => { const v = Number(e.currentTarget.value); setScrub(null); player.seek(v); }}
            onKeyUp={(e) => { const v = Number(e.currentTarget.value); player.seek(v); }}
            aria-label="Seek"
            disabled={!currentTrack}
          />
          <span className="player__time">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="player__right">
        <button type="button" className="icon-btn player__np-btn" onClick={() => openNowPlaying('lyrics')} aria-label="Lyrics" title="Lyrics" disabled={!currentTrack}>
          <span style={{ fontSize: 10, letterSpacing: '0.06em', fontWeight: 600 }}>LYR</span>
        </button>
        <button type="button" className="icon-btn" onClick={() => openNowPlaying('queue')} aria-label="Playback queue" title="Queue">
          <ListMusic size={17} />
        </button>
        <div className="volume-wrap">
          <button type="button" className="icon-btn" onClick={player.toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
            <VolumeIcon size={16} />
          </button>
          <input
            type="range"
            className="range volume-slider"
            min="0"
            max="100"
            value={muted ? 0 : volume}
            style={{ '--fill': `${muted ? 0 : volume}%` }}
            onChange={(e) => player.setVolume(Number(e.target.value))}
            aria-label="Volume"
          />
        </div>
        <button type="button" className="icon-btn" onClick={() => openNowPlaying('visualizer')} aria-label="Now playing view" title="Now playing">
          <Maximize2 size={15} />
        </button>
        <button type="button" className="icon-btn player__mobile-controls" onClick={player.toggle} aria-label={isPlaying ? 'Pause' : 'Play'}>
          {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
      </div>
    </footer>
  );
}
