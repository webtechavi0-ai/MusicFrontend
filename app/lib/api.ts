// Socket.io connects directly to the backend (rewrites cannot proxy websockets).
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? ""
).replace(/\/$/, "");

export interface Track {
  id?: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
  image?: string | (string | { url?: string; link?: string })[];
  coverArt?: string;
  url?: string;
  streamUrl?: string;
  downloadUrl?: string;
  sourceUrl?: string;
  provider?: string;
}

export interface MusicUser {
  _id: string;
  name: string;
  email: string;
}

export interface PlaybackSession {
  currentTrack: Track | null;
  queue: Track[];
  history: Track[];
  isPlaying: boolean;
  position: number;
  playbackUpdatedAt?: string;
  serverTime?: string;
  revision?: number;
}

export interface Playlist {
  _id: string;
  name: string;
  description: string;
  tracks: Track[];
}

export interface ListeningRoom {
  id: string;
  code: string;
  isHost: boolean;
  memberCount: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  position: number;
  revision: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function playbackPosition(session: PlaybackSession): number {
  const elapsed =
    session.isPlaying && session.serverTime && session.playbackUpdatedAt
      ? Math.max(
          0,
          (Date.parse(session.serverTime) -
            Date.parse(session.playbackUpdatedAt)) /
            1000,
        )
      : 0;
  const position = (session.position || 0) + elapsed;
  return session.currentTrack?.duration
    ? Math.min(position, session.currentTrack.duration)
    : position;
}

export async function apiRequest<T>(
  path: string,
  token?: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(options.body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
    cache: "no-store",
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiRequestError(
      "The music service returned an invalid response.",
      response.status,
    );
  }

  if (!payload || typeof payload !== "object") {
    throw new ApiRequestError(
      "The music service returned an invalid response.",
      response.status,
    );
  }

  const envelope = payload as ApiEnvelope<unknown>;
  if (!response.ok || envelope.success !== true) {
    const message =
      response.status === 401 && token && !path.startsWith("/music/rooms/join")
        ? "Your session has expired. Please sign in again."
        : (envelope.message ?? "The request could not be completed.");
    throw new ApiRequestError(message, response.status);
  }

  return payload as T;
}

export function artworkUrls(...tracks: Track[]): string[] {
  const urls = new Set<string>();
  for (const track of tracks) {
    const images = Array.isArray(track.image) ? track.image : [track.image];
    for (const candidate of [track.coverArt, ...images]) {
      const value = typeof candidate === "string" ? candidate : candidate?.url || candidate?.link;
      const url = value?.trim();
      if (url) urls.add(url);
    }
  }
  return [...urls];
}

export function playableTrack(track: Track, ...otherVersions: Track[]): Track {
  const [coverArt, ...alternates] = artworkUrls(track, ...otherVersions);
  // Older JioSaavn detail responses carry a website permalink in url.
  const isSourcePage =
    track.url === track.sourceUrl ||
    /^https?:\/\/(?:www\.)?jiosaavn\.com\//i.test(track.url ?? "");
  const url =
    track.streamUrl ||
    track.downloadUrl ||
    (isSourcePage ? "" : track.url) ||
    "";
  return {
    id: track.id,
    title: track.title,
    artist: track.artist ?? "",
    album: track.album ?? "",
    duration: Number(track.duration) || 0,
    url,
    coverArt: coverArt || "",
    ...(alternates.length > 0 && { image: alternates }),
  };
}

export function formatTime(seconds: number): string {
  seconds = Number(seconds);
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}
