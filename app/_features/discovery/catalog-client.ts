import { apiRequest, playableTrack, type Track } from "@/app/lib/api";
import { scenes } from "./catalog";

function catalogPath(token: string) {
  return token ? "/music/search" : "/discover/search";
}

export async function searchProviderTracks(query: string, token: string) {
  const response = await apiRequest<{ data: { songs: Track[] } }>(
    `${catalogPath(token)}?q=${encodeURIComponent(query)}`,
    token,
  );
  return response.data.songs.map((track) => ({
    ...track,
    duration: Number(track.duration) || 0,
  }));
}

export async function loadDiscoveryTracks(token: string) {
  if (!token) return searchProviderTracks(scenes[0], token);
  const response = await apiRequest<{ data: { songs: Track[] } }>(
    "/music/trending",
    token,
  );
  return response.data.songs;
}

export async function resolveTrack(
  track: Track,
  token: string,
): Promise<Track> {
  let playable = playableTrack(track);
  if (!playable.url && track.id) {
    const details = await apiRequest<{ data: { song: Track } }>(
      `${catalogPath(token)}/${encodeURIComponent(track.id)}`,
      token,
    );
    playable = playableTrack(details.data.song, track);
  }
  if (!playable.url)
    throw new Error("A playable stream is unavailable for this track.");
  return playable;
}
