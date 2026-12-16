import { useState } from "react";
import { Icon } from "@/app/_components/icon";
import { Cover } from "@/app/_components/tracks";
import { formatTime, type Track } from "@/app/lib/api";

interface Props {
  track: Track | null;
  playing: boolean;
  position: number;
  volume: number;
  queueOpen: boolean;
  canGoBack: boolean;
  canGoNext: boolean;
  liked: boolean;
  onLike: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onShuffle: () => void;
  onToggle: () => void;
  onSeek: (position: number) => void;
  onVolume: (volume: number) => void;
  onQueue: () => void;
}

export function PlayerBar(props: Props) {
  const { track, playing, position, volume } = props;
  const [drag, setDrag] = useState<number | null>(null);
  const duration = Number(track?.duration) || 0;
  const time = Math.min(drag ?? position, duration);
  return (
    <footer className="transport" aria-label="Music player">
      <div className="transport-track">
        <Cover track={track} className="transport-art" />
        <div>
          <strong>{track?.title ?? "Nothing playing"}</strong>
          <small>{track?.artist || "Choose a track to start"}</small>
        </div>
        <button
          disabled={!track}
          className="icon-button transport-heart"
          aria-label="Like current song"
          aria-pressed={props.liked}
          onClick={props.onLike}
        >
          <Icon name="heart" size={17} />
        </button>
      </div>
      <div className="transport-center">
        <div className="transport-controls">
          <button
            aria-label="Previous song"
            className="icon-button"
            disabled={!props.canGoBack}
            onClick={props.onPrevious}
          >
            <Icon name="previous" size={17} />
          </button>
          <button
            className="transport-play"
            aria-label={playing ? "Pause" : "Play"}
            onClick={props.onToggle}
          >
            <Icon name={playing ? "pause" : "play"} size={18} />
          </button>
          <button
            aria-label="Next song"
            className="icon-button"
            disabled={!props.canGoNext}
            onClick={props.onNext}
          >
            <Icon name="next" size={17} />
          </button>
        </div>
        <div className="transport-progress">
          <span>{formatTime(time)}</span>
          <input
            aria-label="Seek through song"
            type="range"
            min="0"
            max={duration}
            value={time}
            disabled={!duration}
            onChange={(event) => setDrag(Number(event.target.value))}
            onPointerUp={(event) => {
              props.onSeek(Number(event.currentTarget.value));
              setDrag(null);
            }}
            onPointerCancel={() => setDrag(null)}
            onBlur={() => setDrag(null)}
            onKeyUp={(event) => {
              if (drag !== null) {
                props.onSeek(Number(event.currentTarget.value));
                setDrag(null);
              }
            }}
          />
          <span>{formatTime(duration)}</span>
        </div>
      </div>
      <div className="transport-tools">
        <button
          className="icon-button shuffle-button"
          aria-label="Play a random queued track"
          disabled={!props.canGoNext}
          onClick={props.onShuffle}
        >
          <Icon name="shuffle" size={16} />
        </button>
        <button
          className="icon-button"
          aria-pressed={props.queueOpen}
          aria-label="Show queue"
          onClick={props.onQueue}
        >
          <Icon name="library" size={18} />
        </button>
        <Icon name="volume" size={17} />
        <input
          aria-label="Volume"
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(event) => props.onVolume(Number(event.target.value))}
        />
      </div>
    </footer>
  );
}
