import { useState } from "react";
import { Icon } from "@/app/_components/icon";
import { Cover, EmptyState } from "@/app/_components/tracks";
import type { Track } from "@/app/lib/api";
import { scenes } from "./catalog";

interface Props {
  currentId?: string;
  playing: boolean;
  trending: Track[];
  loading: boolean;
  catalogError?: string;
  onRetry: () => void;
  onPlay: (track: Track) => void;
  onQueue: (track: Track) => void;
  onScene: (scene: string) => void;
  onSearch: () => void;
}

export function Discover({
  currentId,
  playing,
  trending,
  loading,
  catalogError,
  onRetry,
  onPlay,
  onQueue,
  onScene,
  onSearch,
}: Props) {
  const [featureIndex, setFeatureIndex] = useState(0);
  const features = trending.slice(0, 3);
  const selectedIndex = Math.min(featureIndex, features.length - 1);
  const track = features[selectedIndex];
  const selected = playing && currentId === track?.id;
  const picks = trending.slice(1);

  return (
    <div className="discovery">
      {track ? (
        <section className="spotlight" aria-label="Featured tracks">
          <Cover track={track} className="spotlight-photo" />
          <div className="spotlight-content">
            <div className="spotlight-label"><i /> SPOTLIGHT</div>
            <h1>{track.title}</h1>
            <p>{[track.artist, track.album].filter(Boolean).join(" · ")}</p>
            <div className="spotlight-buttons">
              <button className="listen-button" onClick={() => onPlay(track)}>
                <Icon name={selected ? "pause" : "play"} size={15} />
                {selected ? "Pause track" : "Listen now"}
              </button>
              <button
                className="add-button"
                aria-label={`Add ${track.title} to queue`}
                onClick={() => onQueue(track)}
              >
                <Icon name="plus" size={18} />
              </button>
            </div>
          </div>
          {features.length > 1 && (
            <div className="spotlight-pages" aria-label="Choose featured track">
              {features.map((feature, index) => (
                <button
                  aria-label={`Feature ${feature.title}`}
                  aria-pressed={index === selectedIndex}
                  key={`${feature.id}-${index}`}
                  onClick={() => setFeatureIndex(index)}
                >
                  <i />
                </button>
              ))}
            </div>
          )}
        </section>
      ) : loading ? (
        <p role="status">Loading music…</p>
      ) : (
        <EmptyState
          title={catalogError ? "Catalog unavailable" : "No featured tracks"}
          text={catalogError || "Search the catalog for a song or artist."}
          action={catalogError ? "Try again" : "Search music"}
          onAction={catalogError ? onRetry : onSearch}
        />
      )}

      {picks.length > 0 && (
        <section className="picks">
          <header className="shelf-heading">
            <h2>On rotation</h2>
            <button className="text-button" onClick={onSearch}>
              Search music <Icon name="arrow" size={16} />
            </button>
          </header>
          <div className="record-grid">
            {picks.map((item, index) => {
              const active = playing && currentId === item.id;
              return (
                <article className="record" key={`${item.id}-${index}`}>
                  <button
                    className="record-art"
                    onClick={() => onPlay(item)}
                    aria-label={`${active ? "Pause" : "Play"} ${item.title}`}
                  >
                    <Cover track={item} className="record-cover" />
                    <span className="sleeve-play">
                      <Icon name={active ? "pause" : "play"} size={14} />
                    </span>
                  </button>
                  <div className="record-caption">
                    <button onClick={() => onPlay(item)}>
                      <strong>{item.title}</strong>
                      <small>{item.artist}</small>
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Queue ${item.title}`}
                      onClick={() => onQueue(item)}
                    >
                      <Icon name="plus" size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="discovery-scenes">
        <div className="shelf-heading">
          <h2>Explore the scenes</h2>
        </div>
        <div>
          {scenes.map((scene, i) => (
            <button key={scene} onClick={() => onScene(scene)}>
              <i className={`scene-color c${i}`} />
              {scene}
              <Icon name="arrow" size={14} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
