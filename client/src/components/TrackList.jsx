import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Play, Pause, Heart, ListPlus, ListMusic, Mic2, Disc3, User, Trash2, GripVertical, Music2,
} from 'lucide-react';
import { api, formatTime } from '../lib/api';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { MoreButton } from './Menu';
import { AddToPlaylistModal } from './PlaylistModals';
import { CoverArt, EmptyState } from './ui';

function Boom({ playing }) {
  return (
    <span className={`track-row__eq${playing ? '' : ' paused'}`}>
      <i /><i /><i />
    </span>
  );
}

export function TrackRow({
  track, index, contextTracks, context, showAlbum = true,
  onRemove, onDelete, draggable = false,
  onDragStart, onDragOver, onDrop, isDragging, isDropTarget,
}) {
  const player = usePlayer();
  const { user } = useAuth();
  const { toast, bumpLibrary, openNowPlaying } = useUI();
  const navigate = useNavigate();
  const [liked, setLiked] = useState(!!track.liked);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => { setLiked(!!track.liked); }, [track.id, track.liked]);

  const isCurrent = player.currentTrack?.id === track.id;
  const isPlaying = isCurrent && player.isPlaying;

  const playThis = (e) => {
    e?.stopPropagation();
    if (isCurrent) { player.toggle(); return; }
    const list = contextTracks && contextTracks.length ? contextTracks : [track];
    const idx = list.findIndex((t) => t.id === track.id);
    player.playQueue(list, idx >= 0 ? idx : 0, context || null);
  };

  const toggleLike = async (e) => {
    e.stopPropagation();
    if (!user) { toast('Sign in to save tracks to your library.', 'error'); return; }
    const next = !liked;
    setLiked(next);
    player.setTrackLiked(track.id, next);
    try {
      if (next) await api.like(track.id); else await api.unlike(track.id);
      bumpLibrary();
    } catch (err) {
      setLiked(!next);
      player.setTrackLiked(track.id, !next);
      toast(err.message || 'Could not update your library', 'error');
    }
  };

  const menuItems = [
    { label: 'Play next', icon: ListPlus, onClick: () => player.playNext(track) },
    { label: 'Add to queue', icon: ListMusic, onClick: () => player.addToQueue(track) },
    { label: 'Add to playlist', icon: ListMusic, onClick: () => setAddOpen(true) },
    { separator: true },
    { label: 'Go to artist', icon: User, onClick: () => navigate(`/artist/${track.artist?.id}`) },
  ];
  if (track.album?.id) menuItems.push({ label: 'Go to album', icon: Disc3, onClick: () => navigate(`/album/${track.album.id}`) });
  menuItems.push({ label: 'View lyrics', icon: Mic2, onClick: () => {
    if (!isCurrent) player.playQueue(contextTracks || [track], Math.max(0, (contextTracks || [track]).findIndex((t) => t.id === track.id)), context || null);
    openNowPlaying('lyrics');
  } });
  if (onRemove) {
    menuItems.push({ separator: true }, { label: 'Remove from playlist', icon: Trash2, danger: true, onClick: () => onRemove(track) });
  }
  if (onDelete) {
    menuItems.push({ separator: true }, { label: 'Delete upload', icon: Trash2, danger: true, onClick: () => onDelete(track) });
  }

  return (
    <div
      className={`track-row${isCurrent ? ' is-current' : ''}${isDragging ? ' is-dragging' : ''}${isDropTarget ? ' is-drop-target' : ''}`}
      draggable={draggable}
      onDragStart={draggable ? (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(index)); onDragStart?.(index); } : undefined}
      onDragOver={draggable ? (e) => { e.preventDefault(); onDragOver?.(index); } : undefined}
      onDrop={draggable ? (e) => { e.preventDefault(); onDrop?.(index); } : undefined}
      onDoubleClick={playThis}
    >
      <button type="button" className="track-row__index" onClick={playThis} aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}>
        {isCurrent ? (
          <Boom playing={isPlaying} />
        ) : (
          <>
            <span className="track-row__num">{String(index + 1).padStart(2, '0')}</span>
            <Play size={12} fill="currentColor" strokeWidth={0} />
          </>
        )}
      </button>

      <div className="track-row__main">
        <div className="track-row__art">
          <CoverArt src={track.coverUrl} alt="" fallbackSize={14} />
        </div>
        <div className="track-row__text">
          <div className="track-row__title" onClick={playThis}>
            <span className="truncate">{track.title}</span>
            {track.isPreview ? <span className="track-row__preview">Preview</span> : null}
          </div>
          <div className="track-row__artist">
            <Link to={`/artist/${track.artist?.id}`} onClick={(e) => e.stopPropagation()}>{track.artist?.name}</Link>
          </div>
        </div>
      </div>

      {showAlbum ? (
        <div className="track-row__album">
          {track.album?.id ? (
            <Link to={`/album/${track.album.id}`}>{track.album.title}</Link>
          ) : <span>—</span>}
        </div>
      ) : null}

      <div className="track-row__time">{formatTime(track.duration)}</div>

      <div className="track-row__actions">
        {draggable ? <span className="track-row__drag" title="Drag to reorder"><GripVertical size={14} /></span> : null}
        <button
          type="button"
          className={`icon-btn track-row__like${liked ? ' liked' : ''}`}
          onClick={toggleLike}
          aria-label={liked ? `Remove ${track.title} from Liked Songs` : `Save ${track.title} to Liked Songs`}
        >
          <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <MoreButton items={menuItems} label={`More options for ${track.title}`} />
      </div>

      {addOpen ? <AddToPlaylistModal open={addOpen} onClose={() => setAddOpen(false)} track={track} /> : null}
    </div>
  );
}

export default function TrackList({
  tracks, context, showAlbum = true, showHeader = true, onReorder, onRemove, onDelete,
  emptyTitle = 'Nothing here yet', emptyMessage, emptyAction, startIndex = 0,
}) {
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);

  if (!tracks?.length) {
    return (
      <EmptyState
        icon={Music2}
        title={emptyTitle}
        message={emptyMessage}
        action={emptyAction}
      />
    );
  }

  const handleDrop = (to) => {
    if (dragIndex !== null && dragIndex !== to) onReorder?.(dragIndex, to);
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <div className={`track-list${showAlbum ? '' : ' track-list--compact'}`}>
      {showHeader ? (
        <div className="track-list__head">
          <span>#</span>
          <span>Title</span>
          {showAlbum ? <span>Album</span> : null}
          <span className="track-list__dur">Time</span>
          <span />
        </div>
      ) : null}
      {tracks.map((track, i) => (
        <TrackRow
          key={`${track.id}-${track.qid || i}`}
          track={track}
          index={startIndex + i}
          contextTracks={tracks}
          context={context}
          showAlbum={showAlbum}
          onRemove={onRemove}
          onDelete={onDelete}
          draggable={!!onReorder}
          onDragStart={setDragIndex}
          onDragOver={setOverIndex}
          onDrop={handleDrop}
          isDragging={dragIndex === i}
          isDropTarget={overIndex === i && dragIndex !== i}
        />
      ))}
    </div>
  );
}
