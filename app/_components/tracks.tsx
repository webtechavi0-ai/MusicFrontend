import { useState } from "react";
import { artworkUrls, formatTime, type Track, type Playlist } from "@/app/lib/api";
import { Icon } from "@/app/_components/icon";

const fallbackCovers = ["vinyl", "cassette", "synth", "microphone"];

function fallbackCover(track: Track) {
  const identity = track.id || [track.title, track.artist, track.album].join("|");
  let hash = 0;
  for (const character of identity) {
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  }
  return `/covers/${fallbackCovers[hash % fallbackCovers.length]}.webp`;
}

function CoverImage({ sources }: { sources: string[] }) {
  const [index, setIndex] = useState(0);
  const source = sources[index];
  if (!source) return <Icon name="music" size={25} />;

  return (
    // Provider images come from multiple catalog hosts.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={source}
      src={source}
      alt=""
      loading="lazy"
      onError={() => setIndex(index + 1)}
    />
  );
}

export function Cover({
  track,
  className = "",
}: {
  track?: Track | null;
  className?: string;
}) {
  const sources = track ? [...artworkUrls(track), fallbackCover(track)] : [];
  return (
    <div className={`cover ${className}`}>
      <CoverImage key={JSON.stringify(sources)} sources={sources} />
    </div>
  );
}

export function SongRow({
  track,
  index,
  liked,
  playlists,
  onPlay,
  onQueue,
  onLike,
  onAddToPlaylist,
  onRemove,
}: {
  track: Track;
  index: number;
  liked: boolean;
  playlists: Playlist[];
  onPlay: (track: Track) => void;
  onQueue: (track: Track) => void;
  onLike: (track: Track) => void;
  onAddToPlaylist: (track: Track, playlistId: string) => void;
  onRemove?: () => void;
}) {
  return (
    <article className="song-row">
      <button
        aria-label={`Play ${track.title}`}
        className="song-number"
        onClick={() => onPlay(track)}
      >
        <span>{String(index + 1).padStart(2, "0")}</span>
        <Icon name="play" size={17} />
      </button>
      <Cover track={track} className="song-cover" />
      <button className="song-info" onClick={() => onPlay(track)}>
        <span className="song-title">{track.title}</span>
        <span className="song-subtitle">
          {track.artist || "Unknown artist"}
        </span>
      </button>
      <span className="song-album">
        {track.album || track.provider || "Single"}
      </span>
      <span className="song-duration">
        {track.duration ? formatTime(track.duration) : "--:--"}
      </span>
      <div className="song-actions">
        <button
          aria-label={liked ? "Remove from liked songs" : "Like song"}
          className={`icon-button ${liked ? "is-liked" : ""}`}
          onClick={() => onLike(track)}
          title={liked ? "Unlike" : "Like"}
        >
          <Icon name="heart" size={17} />
        </button>
        <button
          aria-label={`Add ${track.title} to queue`}
          className="icon-button"
          onClick={() => onQueue(track)}
          title="Add to queue"
        >
          <Icon name="plus" size={18} />
        </button>
        {onRemove && (
          <button
            aria-label={`Remove ${track.title} from playlist`}
            className="icon-button"
            onClick={onRemove}
            title="Remove from playlist"
          >
            <Icon name="close" size={16} />
          </button>
        )}
        {playlists.length > 0 && (
          <select
            aria-label={`Add ${track.title} to a playlist`}
            className="playlist-select"
            defaultValue=""
            onChange={(event) => {
              if (event.target.value) {
                onAddToPlaylist(track, event.target.value);
                event.target.value = "";
              }
            }}
            title="Add to playlist"
          >
            <option value="">•••</option>
            {playlists.map((playlist) => (
              <option key={playlist._id} value={playlist._id}>
                {playlist.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </article>
  );
}

export function EmptyState({
  title,
  text,
  action,
  onAction,
}: {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name="music" size={23} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      <button className="text-button" onClick={onAction}>
        {action} <Icon name="arrow" size={16} />
      </button>
    </div>
  );
}
