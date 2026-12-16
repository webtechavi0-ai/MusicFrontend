import type { FormEvent, ReactNode } from "react";
import { Icon } from "@/app/_components/icon";
import { EmptyState } from "@/app/_components/tracks";
import type { Playlist, Track } from "@/app/lib/api";

interface Props {
  playlists: Playlist[];
  selectedPlaylist: Playlist | null;
  onSelect: (id: string) => void;
  playTrack: (track: Track) => void;
  removePlaylist: (playlist: Playlist) => void;
  renamePlaylist: (playlist: Playlist) => void;
  removeTrack: (playlist: Playlist, index: number) => void;
  createPlaylist: (event: FormEvent<HTMLFormElement>) => void;
  showPlaylistForm: boolean;
  setShowPlaylistForm: (open: boolean) => void;
  playlistName: string;
  setPlaylistName: (name: string) => void;
  renderTracks: (
    tracks: Track[],
    onRemove?: (index: number) => void,
  ) => ReactNode;
}

export function PlaylistsView({
  playlists,
  selectedPlaylist,
  onSelect,
  playTrack,
  removePlaylist,
  renamePlaylist,
  removeTrack,
  createPlaylist,
  showPlaylistForm,
  setShowPlaylistForm,
  playlistName,
  setPlaylistName,
  renderTracks,
}: Props) {
  return (
    <section className="page-section">
      <div className="page-heading page-heading-row">
        <div>
          <span className="section-kicker">SOUNDTRACKS, YOUR WAY</span>
          <h1>
            Your playlists<span className="heading-dot">.</span>
          </h1>
          <p>Little worlds made out of songs.</p>
        </div>
        <button
          className="primary-button"
          onClick={() => setShowPlaylistForm(true)}
        >
          <Icon name="plus" size={17} /> New playlist
        </button>
      </div>
      {showPlaylistForm && (
        <form className="create-playlist-form" onSubmit={createPlaylist}>
          <label htmlFor="playlist-name">Name your new playlist</label>
          <div>
            <input
              autoFocus
              id="playlist-name"
              maxLength={120}
              onChange={(event) => setPlaylistName(event.target.value)}
              placeholder="A name that feels like you…"
              required
              value={playlistName}
            />
            <button className="primary-button" type="submit">
              Create
            </button>
            <button
              aria-label="Cancel"
              className="icon-button"
              onClick={() => setShowPlaylistForm(false)}
              type="button"
            >
              <Icon name="close" />
            </button>
          </div>
        </form>
      )}
      {playlists.length === 0 ? (
        <EmptyState
          title="Every playlist starts somewhere."
          text="Give a collection a name, then add songs as you find them."
          action="Create a playlist"
          onAction={() => setShowPlaylistForm(true)}
        />
      ) : (
        <>
          <div className="playlist-grid">
            {playlists.map((playlist, index) => (
              <button
                className={`playlist-card ${selectedPlaylist?._id === playlist._id ? "selected" : ""}`}
                key={playlist._id}
                onClick={() => onSelect(playlist._id)}
              >
                <span className={`playlist-card-art art-tone-${index % 4}`}>
                  <Icon name="music" size={28} />
                  <span>{String(index + 1).padStart(2, "0")}</span>
                </span>
                <strong>{playlist.name}</strong>
                <span>
                  {playlist.tracks.length}{" "}
                  {playlist.tracks.length === 1 ? "song" : "songs"}
                </span>
              </button>
            ))}
          </div>
          {selectedPlaylist && (
            <div className="playlist-detail">
              <div className="playlist-detail-heading">
                <div>
                  <span className="section-kicker">YOUR COLLECTION</span>
                  <h2>{selectedPlaylist.name}</h2>
                  <p>
                    {selectedPlaylist.description ||
                      `${selectedPlaylist.tracks.length} songs`}
                  </p>
                </div>
                <div className="playlist-detail-actions">
                  <button
                    className="primary-button"
                    disabled={!selectedPlaylist.tracks.length}
                    onClick={() =>
                      selectedPlaylist.tracks[0] &&
                      void playTrack(selectedPlaylist.tracks[0])
                    }
                  >
                    <Icon name="play" size={16} /> Play
                  </button>
                  <button
                    className="subtle-button"
                    onClick={() => void renamePlaylist(selectedPlaylist)}
                  >
                    Rename
                  </button>
                  <button
                    className="subtle-button"
                    onClick={() => void removePlaylist(selectedPlaylist)}
                  >
                    Delete playlist
                  </button>
                </div>
              </div>
              {selectedPlaylist.tracks.length ? (
                renderTracks(selectedPlaylist.tracks, (index) =>
                  removeTrack(selectedPlaylist, index),
                )
              ) : (
                <p className="playlist-empty">
                  Your playlist is ready for its first song. Search for music
                  and add a track using the playlist menu.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
