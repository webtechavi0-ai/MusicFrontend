"use client";

import { toast } from "sonner";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useLiveSession } from "./rooms/use-live-session";
import { PlaylistsView } from "./library/playlists-view";
import { SearchView } from "./discovery/search-view";
import { RoomView } from "./rooms/room-view";
import {
  ApiRequestError,
  apiRequest,
  MusicUser,
  playbackPosition,
  PlaybackSession,
  Playlist,
  Track,
} from "@/app/lib/api";

import { Icon, type IconName } from "@/app/_components/icon";
import { Cover, SongRow, EmptyState } from "@/app/_components/tracks";
import { AuthScreen } from "@/app/_features/auth/auth-screen";
import { LoginModal } from "@/app/_features/auth/login-modal";
import { loadDiscoveryTracks, searchProviderTracks, resolveTrack } from "./discovery/catalog-client";
import { Discover } from "@/app/_features/discovery/discover";
import { scenes } from "@/app/_features/discovery/catalog";
import { PlayerBar } from "@/app/_features/player/player-bar";

type View = "home" | "search" | "library" | "playlists" | "rooms";
export function MusicWorkspace() {
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const [queuePanel, setQueuePanel] = useState<"queue" | "lyrics">("queue");
  const [lyrics, setLyrics] = useState<{
    trackId: string;
    text: string;
    copyright: string;
    state: "loading" | "ready" | "missing" | "error";
    errorMessage?: string;
  } | null>(null);
  const [history, setHistory] = useState<Track[]>([]);
  const [recommendations, setRecommendations] = useState<
    { title: string; artist: string; album?: string }[]
  >([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [volume, setVolume] = useState(72);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchRequest = useRef(0);
  const liveSearchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [token, setToken] = useState("");
  const [user, setUser] = useState<MusicUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState<View>("home");
  const [catalog, setCatalog] = useState<{
    token: string;
    songs: Track[];
    error?: string;
  } | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const currentCatalog = catalog?.token === token ? catalog : null;
  const trending = currentCatalog?.songs ?? [];
  const [results, setResults] = useState<Track[]>([]);
  const [liked, setLiked] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [session, setSession] = useState<PlaybackSession | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPlaylist =
    playlists.find((playlist) => playlist._id === selectedId) ?? null;
  const [playlistName, setPlaylistName] = useState("");
  const [showPlaylistForm, setShowPlaylistForm] = useState(false);
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [position, setPosition] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const sessionRef = useRef<PlaybackSession | null>(null);
  const positionRef = useRef(0);
  useEffect(() => {
    positionRef.current = position;
  }, [position]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100;
  }, [volume, booting, authMode]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") setQueueOpen(false);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const live = useLiveSession({
    token,
    audioRef,
    sessionRef,
    setSession,
    setPosition,
    reportError,
  });
  const { room, roomPlayback } = live;
  const currentTrack = room
    ? room.currentTrack
    : (session?.currentTrack ?? null);
  const isPlaying = room ? room.isPlaying : Boolean(session?.isPlaying);
  const loadWorkspace = useCallback(async (sessionToken: string) => {
    const [playerData, supplementalData] = await Promise.all([
      apiRequest<{ data: { session: PlaybackSession } }>(
        "/music/session",
        sessionToken,
      ),
      Promise.allSettled([
        apiRequest<{ data: { songs: Track[] } }>("/music/liked", sessionToken),
        apiRequest<{ data: { playlists: Playlist[] } }>(
          "/music/playlists",
          sessionToken,
        ),
        apiRequest<{ data: { history: Track[] } }>(
          "/music/history",
          sessionToken,
        ),
        apiRequest<{
          data: {
            recommendations: { title: string; artist: string; album?: string }[];
          };
        }>("/music/recommendations", sessionToken),
      ]),
    ]);
    setSession(playerData.data.session);
    sessionRef.current = playerData.data.session;
    setPosition(playbackPosition(playerData.data.session));
    const [likedData, playlistData, historyData, recData] =
      supplementalData;
    const failures: string[] = [];
    if (likedData.status === "fulfilled") setLiked(likedData.value.data.songs);
    else
      failures.push(
        likedData.reason instanceof Error
          ? likedData.reason.message
          : "Liked songs couldn't be loaded.",
      );
    if (playlistData.status === "fulfilled")
      setPlaylists(playlistData.value.data.playlists);
    else
      failures.push(
        playlistData.reason instanceof Error
          ? playlistData.reason.message
          : "Playlists couldn't be loaded.",
      );
    if (historyData.status === "fulfilled")
      setHistory(historyData.value.data.history);
    else
      failures.push(
        historyData.reason instanceof Error
          ? historyData.reason.message
          : "Listening history couldn't be loaded.",
      );
    if (recData.status === "fulfilled")
      setRecommendations(recData.value.data.recommendations);
    else
      failures.push(
        recData.reason instanceof Error
          ? recData.reason.message
          : "Recommendations couldn't be loaded.",
      );
    if (failures.length) toast.error(failures[0]);
  }, []);

  const performLiveSearch = useCallback(async (value: string) => {
    const request = ++searchRequest.current;
    setView("search");
    setQuery(value);
    setResults([]);
    setBusy(true);

    try {
      const songs = await searchProviderTracks(value, token);
      if (request === searchRequest.current) setResults(songs);
    } catch (requestError) {
      if (request !== searchRequest.current) return;
      if (requestError instanceof TypeError)
        toast.error("Couldn’t reach the music catalog.");
      else
        toast.error(
          requestError instanceof Error
            ? requestError.message
            : "Something went wrong. Please try again.",
        );
    } finally {
      if (request === searchRequest.current) setBusy(false);
    }
  }, [token]);

  useEffect(() => {
    const value = searchInput.trim();
    if (value.length < 3) {
      searchRequest.current++;
      const timer = setTimeout(() => {
        liveSearchTimer.current = null;
        setQuery("");
        setResults([]);
        setBusy(false);
      }, 0);
      liveSearchTimer.current = timer;
      return () => {
        clearTimeout(timer);
        if (liveSearchTimer.current === timer) liveSearchTimer.current = null;
      };
    }

    const timer = setTimeout(() => {
      liveSearchTimer.current = null;
      void performLiveSearch(value);
    }, 300);
    liveSearchTimer.current = timer;

    return () => {
      clearTimeout(timer);
      if (liveSearchTimer.current === timer) liveSearchTimer.current = null;
    };
  }, [searchInput, performLiveSearch]);

  useEffect(() => {
    if (booting) return;
    let active = true;
    loadDiscoveryTracks(token).then(
      (songs) => {
        if (active) setCatalog({ token, songs });
      },
      (error: unknown) => {
        if (active) setCatalog({
          token,
          songs: [],
          error: error instanceof TypeError || !(error instanceof Error)
            ? "Couldn’t reach the music catalog."
            : error.message,
        });
      },
    );
    return () => { active = false; };
  }, [booting, token, catalogAttempt]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const savedToken = window.localStorage.getItem("twinsoul-token");
      if (!savedToken) {
        setBooting(false);
        return;
      }
      try {
        const profile = await apiRequest<{ data: { user: MusicUser } }>(
          "/auth/me",
          savedToken,
        );
        if (!active) return;
        setToken(savedToken);
        setUser(profile.data.user);
        await loadWorkspace(savedToken);
      } catch (restoreError) {
        if (!active) return;
        if (
          restoreError instanceof ApiRequestError &&
          restoreError.status === 401
        ) {
          window.localStorage.removeItem("twinsoul-token");
        }
        toast.error(
          restoreError instanceof Error
            ? restoreError.message
            : "Your music workspace couldn't be loaded.",
        );
      } finally {
        if (active) setBooting(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, [loadWorkspace]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrack?.url) {
      audio.pause();
      return;
    }
    if (audio.dataset.trackUrl !== currentTrack.url) {
      audio.dataset.trackUrl = currentTrack.url;
      audio.src = new URL(currentTrack.url, window.location.href).href;
      audio.load();
      const resumeAtPosition = () => {
        if (positionRef.current > 0) {
          audio.currentTime = Math.min(
            positionRef.current,
            audio.duration || positionRef.current,
          );
        }
      };
      audio.addEventListener("loadedmetadata", resumeAtPosition, {
        once: true,
      });
      if (isPlaying) {
        void audio.play().catch(handlePlaybackFailure);
      }
      return () =>
        audio.removeEventListener("loadedmetadata", resumeAtPosition);
    }
    if (isPlaying) {
      void audio.play().catch(handlePlaybackFailure);
    } else {
      audio.pause();
    }
  }, [currentTrack?.url, isPlaying, booting, authMode]);

  // Keep the play/pause button truthful: when the audio element can't play
  // (autoplay blocked, stream error), flip the state back to paused instead of
  // leaving the UI on "playing" while it is silent.
  function handlePlaybackFailure(error?: unknown, quiet = false) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    if (!quiet) toast.error("Playback couldn't start. Try pressing play again.");
    if (room || !sessionRef.current?.isPlaying) return;
    setSession((existing) => existing && { ...existing, isPlaying: false });
    if (token)
      void apiRequest<{ data: { session: PlaybackSession } }>(
        "/music/session/playback",
        token,
        { method: "POST", body: { action: "pause" } },
      ).catch(() => undefined);
  }

  function applySession(nextSession: PlaybackSession) {
    sessionRef.current = nextSession;
    setSession(nextSession);
    setPosition(playbackPosition(nextSession));
  }

  async function onAuthenticated(newToken: string, newUser: MusicUser) {
    window.localStorage.setItem("twinsoul-token", newToken);
    setSession(null);
    setPosition(0);
    setAuthMode(null);
    setToken(newToken);
    setUser(newUser);
    toast.success("You’re signed in.");

    try {
      await loadWorkspace(newToken);
    } catch (loadError) {
      toast.error(
        loadError instanceof Error
          ? loadError.message
          : "Music data couldn't be loaded.",
      );
    }
  }

  function reportError(requestError: unknown) {
    toast.error(
      requestError instanceof Error
        ? requestError.message
        : "Something went wrong. Please try again.",
    );
  }

  async function searchCatalog(
    event?: FormEvent<HTMLFormElement>,
    searchTerm = searchInput,
  ) {
    event?.preventDefault();
    if (liveSearchTimer.current) {
      clearTimeout(liveSearchTimer.current);
      liveSearchTimer.current = null;
    }
    const value = searchTerm.trim();
    if (!value) {
      toast.error("Enter a song, artist, or mood to search.");
      return;
    }
    const request = ++searchRequest.current;
    setView("search");
    setQuery(value);
    setResults([]);
    setBusy(true);

    try {
      const songs = await searchProviderTracks(value, token);
      if (request === searchRequest.current) setResults(songs);
    } catch (requestError) {
      if (request !== searchRequest.current) return;
      if (requestError instanceof TypeError)
        toast.error("Couldn’t reach the music catalog.");
      else reportError(requestError);
    } finally {
      if (request === searchRequest.current) setBusy(false);
    }
  }

  function playGuestTrack(track: Track, consumeQueue = false) {
    setSession((existing) => ({
      currentTrack: track,
      isPlaying: true,
      position: 0,
      queue: (existing?.queue ?? []).slice(consumeQueue ? 1 : 0),
      history: existing?.currentTrack
        ? [existing.currentTrack, ...existing.history].slice(0, 50)
        : [],
    }));
    setPosition(0);
    if (audioRef.current) audioRef.current.currentTime = 0;
  }

  async function playTrack(track: Track) {
    setBusy(true);

    try {
      const readyTrack = await resolveTrack(track, token);
      if (!token) {
        playGuestTrack(readyTrack);
      } else if (room) {
        await roomPlayback("set_track", readyTrack);
      } else {
        const response = await apiRequest<{
          data: { session: PlaybackSession };
        }>("/music/session/playback", token, {
          method: "POST",
          body: { action: "set_track", track: readyTrack },
        });
        applySession(response.data.session);
        if (audioRef.current) audioRef.current.currentTime = 0;
      }
    } catch (requestError) {
      reportError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function queueTrack(track: Track) {

    try {
      const readyTrack = await resolveTrack(track, token);
      if (!token) {
        setSession((existing) => ({
          currentTrack: null,
          isPlaying: false,
          history: [],
          position: 0,
          ...existing,
          queue: [...(existing?.queue ?? []), readyTrack],
        }));
        toast.success(`Added “${track.title}” to your queue.`);
        return;
      }
      const response = await apiRequest<{ data: { queue: Track[] } }>(
        "/music/queue",
        token,
        { method: "POST", body: { track: readyTrack } },
      );
      setSession((existing) =>
        existing ? { ...existing, queue: response.data.queue } : existing,
      );
      toast.success(`Added “${track.title}” to your queue.`);
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function toggleLike(track: Track) {
    if (!token) {
      toast.error("Sign in to save songs to your library.");
      setAuthMode("login");
      return;
    }
    if (!track.id) {
      toast.error("This song is missing its catalog ID and can't be saved.");
      return;
    }
    const isLiked = liked.some((item) => item.id === track.id);
    try {
      if (isLiked) {
        await apiRequest(
          `/music/liked/${encodeURIComponent(track.id)}`,
          token,
          { method: "DELETE" },
        );
        setLiked((existing) => existing.filter((item) => item.id !== track.id));
        toast.success("Removed from your liked songs.");
      } else {
        const readyTrack = await resolveTrack(track, token);
        await apiRequest("/music/liked", token, {
          method: "POST",
          body: { track: readyTrack },
        });
        setLiked((existing) => [
          readyTrack,
          ...existing.filter((item) => item.id !== readyTrack.id),
        ]);
        toast.success("Saved to your liked songs.");
      }
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function addToPlaylist(track: Track, playlistId: string) {
    try {
      const readyTrack = await resolveTrack(track, token);
      const response = await apiRequest<{ data: { playlist: Playlist } }>(
        `/music/playlists/${encodeURIComponent(playlistId)}/tracks`,
        token,
        { method: "POST", body: { track: readyTrack } },
      );
      setPlaylists((existing) =>
        existing.map((item) =>
          item._id === response.data.playlist._id
            ? response.data.playlist
            : item,
        ),
      );
      toast.success(`Added to ${response.data.playlist.name}.`);
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function createPlaylist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = playlistName.trim();
    if (!name) return;
    try {
      const response = await apiRequest<{ data: { playlist: Playlist } }>(
        "/music/playlists",
        token,
        { method: "POST", body: { name } },
      );
      setPlaylists((existing) => [response.data.playlist, ...existing]);
      setSelectedId(response.data.playlist._id);
      setShowPlaylistForm(false);
      setPlaylistName("");
      setView("playlists");
      toast.success("Your playlist is ready.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function removePlaylist(playlist: Playlist) {
    if (!window.confirm(`Delete “${playlist.name}”? This can't be undone.`))
      return;
    try {
      await apiRequest(
        `/music/playlists/${encodeURIComponent(playlist._id)}`,
        token,
        { method: "DELETE" },
      );
      setPlaylists((existing) =>
        existing.filter((item) => item._id !== playlist._id),
      );
      setSelectedId(null);
      toast.success("Playlist deleted.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function removeFromQueue(index: number, track: Track) {
    if (!token) {
      setSession(
        (existing) =>
          existing && {
            ...existing,
            queue: existing.queue.filter((_, i) => i !== index),
          },
      );
      return;
    }
    try {
      const response = await apiRequest<{ data: { queue: Track[] } }>(
        "/music/queue",
        token,
        {
          method: "DELETE",
          body: { index, ...(track.id ? { trackId: track.id } : {}) },
        },
      );
      setSession((existing) =>
        existing ? { ...existing, queue: response.data.queue } : existing,
      );
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function playNext() {
    if (!token) {
      if (session?.queue[0]) playGuestTrack(session.queue[0], true);
      else
        setSession((existing) => existing && { ...existing, isPlaying: false });
      return;
    }
    if (room) {
      const next = session?.queue[0];
      if (!next) {
        await roomPlayback("pause");
        return;
      }
      if (await roomPlayback("set_track", next)) await removeFromQueue(0, next);
      return;
    }
    if (!session?.queue.length) {
      try {
        const response = await apiRequest<{
          data: { session: PlaybackSession };
        }>("/music/session/playback", token, {
          method: "POST",
          body: { action: "pause" },
        });
        applySession(response.data.session);
      } catch (requestError) {
        reportError(requestError);
      }
      return;
    }
    try {
      const response = await apiRequest<{ data: { session: PlaybackSession } }>(
        "/music/session/playback",
        token,
        {
          method: "POST",
          body: { action: "next", queuedTrackId: session.queue[0].id },
        },
      );
      applySession(response.data.session);
      if (audioRef.current) audioRef.current.currentTime = 0;
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function togglePlayback() {
    if (!token) {
      if (!currentTrack) {
        if (session?.queue[0]) playGuestTrack(session.queue[0], true);
        else if (trending[0]) await playTrack(trending[0]);
        else navigate("search");
        return;
      }
      setSession(
        (existing) =>
          existing && { ...existing, isPlaying: !existing.isPlaying },
      );
      return;
    }
    if (room) {
      await roomPlayback(
        isPlaying ? "pause" : "play",
        currentTrack ?? undefined,
      );
      return;
    }
    if (!currentTrack?.title) {
      if (trending[0]) await playTrack(trending[0]);
      else navigate("search");
      return;
    }
    if (!currentTrack.url) {
      toast.error("This track has no playable stream. Choose another song.");
      return;
    }
    try {
      const response = await apiRequest<{ data: { session: PlaybackSession } }>(
        "/music/session/playback",
        token,
        { method: "POST", body: { action: isPlaying ? "pause" : "play" } },
      );
      applySession(response.data.session);
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function seekTo(value: number) {
    setPosition(value);
    if (!token) {
      if (audioRef.current) audioRef.current.currentTime = value;
      return;
    }
    try {
      if (room) {
        await roomPlayback("seek", currentTrack ?? undefined, value);
      } else {
        const response = await apiRequest<{
          data: { session: PlaybackSession };
        }>("/music/session/playback", token, {
          method: "POST",
          body: { action: "seek", position: value },
        });
        applySession(response.data.session);
        if (audioRef.current) audioRef.current.currentTime = value;
      }
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function clearQueue() {
    if (!token) {
      setSession((existing) => existing && { ...existing, queue: [] });
      return;
    }
    try {
      const response = await apiRequest<{ data: { queue: Track[] } }>(
        "/music/queue/clear",
        token,
        { method: "DELETE" },
      );
      setSession((existing) =>
        existing ? { ...existing, queue: response.data.queue } : existing,
      );
      toast.success("Queue cleared.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function clearHistory() {
    const trackIds = history
      .map((track) => track.id)
      .filter((id): id is string => Boolean(id));
    if (!trackIds.length) return;
    try {
      const response = await apiRequest<{
        data: { deletedCount: number };
      }>("/music/history", token, {
        method: "DELETE",
        body: { trackIds: trackIds.slice(0, 1000) },
      });
      const removedIds = new Set(trackIds);
      setHistory((existing) =>
        existing.filter((track) => !track.id || !removedIds.has(track.id)),
      );
      setSession((existing) =>
        existing
          ? {
              ...existing,
              history: existing.history.filter(
                (track) => !track.id || !removedIds.has(track.id),
              ),
            }
          : existing,
      );
      toast.success(
        response.data.deletedCount
          ? "Listening history cleared."
          : "No matching listening history was found.",
      );
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function loadLyrics(track: Track | null) {
    if (!token) {
      toast.error("Sign in to view lyrics.");
      setAuthMode("login");
      return;
    }
    const id = track?.id;
    if (!id) {
      toast.error("Lyrics aren't available for this track.");
      return;
    }
    setLyrics({ trackId: id, text: "", copyright: "", state: "loading" });
    try {
      const response = await apiRequest<{
        data: { lyrics: string; copyright?: string };
      }>(
        `/music/search/${encodeURIComponent(id)}/lyrics`,
        token,
      );
      setLyrics({
        trackId: id,
        text: response.data.lyrics,
        copyright: response.data.copyright ?? "",
        state: "ready",
      });
    } catch (requestError) {
      if (requestError instanceof ApiRequestError && requestError.status === 404) {
        setLyrics({ trackId: id, text: "", copyright: "", state: "missing" });
        return;
      }
      const errorMessage =
        requestError instanceof Error
          ? requestError.message
          : "Lyrics couldn't be loaded.";
      setLyrics({
        trackId: id,
        text: "",
        copyright: "",
        state: "error",
        errorMessage,
      });
      reportError(requestError);
    }
  }

  async function renamePlaylist(playlist: Playlist) {
    const name = window.prompt("Rename playlist", playlist.name)?.trim();
    if (!name || name === playlist.name) return;
    try {
      const response = await apiRequest<{ data: { playlist: Playlist } }>(
        `/music/playlists/${encodeURIComponent(playlist._id)}`,
        token,
        { method: "PUT", body: { name } },
      );
      setPlaylists((existing) =>
        existing.map((item) =>
          item._id === playlist._id ? response.data.playlist : item,
        ),
      );
      toast.success("Playlist renamed.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function removeFromPlaylist(playlist: Playlist, index: number) {
    try {
      const response = await apiRequest<{ data: { playlist: Playlist } }>(
        `/music/playlists/${encodeURIComponent(playlist._id)}`,
        token,
        {
          method: "PUT",
          body: { tracks: playlist.tracks.filter((_, i) => i !== index) },
        },
      );
      setPlaylists((existing) =>
        existing.map((item) =>
          item._id === playlist._id ? response.data.playlist : item,
        ),
      );
      toast.success("Removed from playlist.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function logout() {
    try {
      await apiRequest("/auth/logout", token, { method: "POST", body: {} });
    } catch (requestError) {
      reportError(requestError);
    } finally {
      window.localStorage.removeItem("twinsoul-token");
      setToken("");
      setUser(null);
      live.resetRoom();
      setSession(null);
      setLiked([]);
      setHistory([]);
      setRecommendations([]);
      setLyrics(null);
      setPlaylists([]);
      setCatalog(null);
      setSelectedId(null);
      setResults([]);
      setView("home");
      setQuery("");
      setSearchInput("");
      setPosition(0);
      setShowPlaylistForm(false);
      setQueueOpen(false);
      searchRequest.current++;
    }
  }

  if (booting) {
    return (
      <main className="loading-screen">
        <span className="loading-orb">
          <Icon name="music" size={24} />
        </span>
        <span>Finding your frequency…</span>
      </main>
    );
  }

  if (authMode === "signup" && !user)
    return (
      <AuthScreen
        onSuccess={onAuthenticated}
        onLogin={() => setAuthMode("login")}
        onBack={() => {
          setView("home");
          setAuthMode(null);
        }}
      />
    );

  function navigate(next: View) {
    setQueueOpen(false);

    if (!token && ["playlists", "rooms", "library"].includes(next)) {
      toast.error("Sign in to open your private music space.");
      setAuthMode("login");
      return;
    }

    setView(next);
  }
  function regionalSearch(scene: string) {
    setSearchInput(scene);
  }

  function renderTracks(tracks: Track[], onRemove?: (index: number) => void) {
    return (
      <div className="track-list">
        {tracks.map((track, index) => (
          <SongRow
            key={`${track.provider}-${track.id}-${index}`}
            track={track}
            index={index}
            liked={liked.some((item) => item.id === track.id)}
            playlists={playlists}
            onPlay={playTrack}
            onLike={toggleLike}
            onQueue={queueTrack}
            onAddToPlaylist={addToPlaylist}
            onRemove={onRemove ? () => onRemove(index) : undefined}
          />
        ))}
      </div>
    );
  }

  const navItems: { id: View; label: string; icon: IconName }[] = [
    { id: "home", label: "Discover", icon: "home" },
    { id: "search", label: "Search", icon: "search" },
    { id: "library", label: "Your library", icon: "library" },
    { id: "playlists", label: "Playlists", icon: "playlist" },
    { id: "rooms", label: "Listening room", icon: "room" },
  ];

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <button
          className="wordmark"
          onClick={() => navigate("home")}
          aria-label="TwinSoul home"
        >
          <span className="wave-logo" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          TwinSoul<span className="logo-period">.</span>
        </button>
        <div className="sidebar-caption">MENU</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              aria-current={view === item.id ? "page" : undefined}
              className={`nav-item ${view === item.id ? "active" : ""}`}
              key={item.id}
              onClick={() => navigate(item.id)}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
              {item.id === "rooms" && room && <span className="nav-live-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-caption scene-label">BROWSE BY SCENE</div>
        <div className="scene-links">
          {scenes.map((scene, index) => (
            <button key={scene} onClick={() => regionalSearch(scene)}>
              <i className={`scene-color c${index}`} />
              {scene}
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button className="room-promo" onClick={() => navigate("rooms")}>
            <span className="room-promo-icon">
              <Icon name="headphones" size={22} />
            </span>
            <strong>Listening rooms</strong>
            <small>Play together in real time</small>
            <Icon name="arrow" size={15} />
          </button>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="location">
            <Icon name="disc" size={20} />
            <strong>{navItems.find((item) => item.id === view)?.label}</strong>
          </div>
          <form
            className="top-search"
            onSubmit={(event) => void searchCatalog(event)}
          >
            <Icon name="search" size={17} />
            <input
              ref={searchRef}
              aria-label="Search music"
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search songs and artists"
              value={searchInput}
            />
            <kbd>⌘ K</kbd>
          </form>
          {user ? (
            <button
              className="account-button"
              onClick={() => void logout()}
              title="Sign out"
              aria-label="Sign out"
            >
              <span>{user.name[0]}</span>
              <Icon name="logout" size={16} />
            </button>
          ) : (
            <div className="auth-actions">
              <button
                className="text-button"
                onClick={() => setAuthMode("signup")}
              >
                Sign up
              </button>
              <button
                className="account-button"
                onClick={() => setAuthMode("login")}
              >
                Sign in <Icon name="arrow" size={15} />
              </button>
            </div>
          )}
        </header>

        <div className="content-scroll">
          {view === "home" && (
            <Discover
              currentId={currentTrack?.id}
              playing={isPlaying}
              onPlay={(track) =>
                track.id === currentTrack?.id
                  ? void togglePlayback()
                  : void playTrack(track)
              }
              onQueue={queueTrack}
              onScene={regionalSearch}
              trending={trending}
              loading={!currentCatalog}
              catalogError={currentCatalog?.error}
              onRetry={() => {
                setCatalog(null);
                setCatalogAttempt((attempt) => attempt + 1);
              }}
              onSearch={() => navigate("search")}
            />
          )}
          {view === "search" && (
            <SearchView
              query={query}
              searchInput={searchInput}
              setSearchInput={setSearchInput}
              busy={busy}
              results={results}
              searchCatalog={searchCatalog}
              renderTracks={renderTracks}
              onClear={() => {
                searchRequest.current++;
                setQuery("");
                setResults([]);
                setSearchInput("");
                setBusy(false);
              }}
            />
          )}
          {view === "library" && (
            <section className="page-section">
              <div className="page-heading">
                <span className="section-kicker">THE ONES YOU KEEP</span>
                <h1>
                  Your library<span className="heading-dot">.</span>
                </h1>
                <p>A collection of songs that feel a little like you.</p>
              </div>
              {recommendations.length > 0 && (
                <div className="suggestions">
                  <span className="section-kicker">SUGGESTED FOR YOU</span>
                  <div className="suggestion-chips">
                    {recommendations.map((item) => (
                      <button
                        key={`${item.title}-${item.artist}`}
                        className="chip"
                        onClick={() => {
                          const term = `${item.title} ${item.artist}`;
                          setSearchInput(term);
                        }}
                      >
                        {item.title} · {item.artist}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {liked.length ? (
                <>
                  <div className="library-summary">
                    <span className="library-heart">
                      <Icon name="heart" size={22} />
                    </span>
                    <div>
                      <strong>Liked songs</strong>
                      <span>
                        {liked.length} tracks · only you can see this collection
                      </span>
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => void playTrack(liked[0])}
                    >
                      <Icon name="play" size={16} /> Play first track
                    </button>
                  </div>
                  {renderTracks(liked)}
                </>
              ) : (
                <EmptyState
                  title="Your collection starts here."
                  text="Tap the heart next to any song to keep it close."
                  action="Find some music"
                  onAction={() => setView("search")}
                />
              )}
              {history.length > 0 && (
                <div className="history-section">
                  <div className="page-heading-row">
                    <div>
                      <span className="section-kicker">RECENTLY PLAYED</span>
                      <h2>Listening history</h2>
                    </div>
                    <button
                      className="subtle-button"
                      onClick={() => void clearHistory()}
                    >
                      Clear history
                    </button>
                  </div>
                  {renderTracks(history.slice(0, 20))}
                </div>
              )}
            </section>
          )}

          {view === "playlists" && (
            <PlaylistsView
              playlists={playlists}
              selectedPlaylist={selectedPlaylist}
              onSelect={setSelectedId}
              playTrack={playTrack}
              removePlaylist={removePlaylist}
              renamePlaylist={renamePlaylist}
              removeTrack={removeFromPlaylist}
              createPlaylist={createPlaylist}
              showPlaylistForm={showPlaylistForm}
              setShowPlaylistForm={setShowPlaylistForm}
              playlistName={playlistName}
              setPlaylistName={setPlaylistName}
              renderTracks={renderTracks}
            />
          )}
          {view === "rooms" && (
            <RoomView
              live={live}
              currentTrack={currentTrack}
              userId={user?._id}
              onSearch={() => navigate("search")}
            />
          )}
        </div>
      </section>

      {queueOpen && (
        <aside className="queue-panel" aria-label="Play queue">
          <header>
            <div className="panel-tabs" role="tablist">
              <button
                aria-selected={queuePanel === "queue"}
                className={queuePanel === "queue" ? "active" : ""}
                onClick={() => setQueuePanel("queue")}
                role="tab"
              >
                Up next
              </button>
              <button
                aria-selected={queuePanel === "lyrics"}
                className={queuePanel === "lyrics" ? "active" : ""}
                onClick={() => {
                  setQueuePanel("lyrics");
                  if (lyrics?.trackId !== currentTrack?.id)
                    void loadLyrics(currentTrack);
                }}
                role="tab"
              >
                Lyrics
              </button>
            </div>
            <button
              className="icon-button"
              aria-label="Close queue"
              onClick={() => setQueueOpen(false)}
            >
              <Icon name="close" />
            </button>
          </header>
          {queuePanel === "lyrics" ? (
            <div className="lyrics-panel">
              {!currentTrack?.id ? (
                <p>Play a song to see its lyrics.</p>
              ) : lyrics?.trackId !== currentTrack.id ||
                lyrics.state === "loading" ? (
                <p>Finding lyrics…</p>
              ) : lyrics.state === "missing" ? (
                <p>Lyrics aren&apos;t available for this track.</p>
              ) : lyrics.state === "error" ? (
                <p>{lyrics.errorMessage}</p>
              ) : (
                <>
                  <pre>{lyrics.text}</pre>
                  {lyrics.copyright && <small>{lyrics.copyright}</small>}
                </>
              )}
            </div>
          ) : (
            <>
              {session?.queue.length ? (
                <>
                  <button
                    className="subtle-button queue-clear"
                    onClick={() => void clearQueue()}
                  >
                    Clear queue
                  </button>
                  {session.queue.map((track, index) => (
                    <div className="queue-item" key={`${track.id}-${index}`}>
                      <Cover track={track} className="queue-cover" />
                      <div>
                        <strong>{track.title}</strong>
                        <span>{track.artist}</span>
                      </div>
                      <button
                        className="icon-button"
                        aria-label={`Remove ${track.title} from queue`}
                        onClick={() => void removeFromQueue(index, track)}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </div>
                  ))}
                </>
              ) : (
                <p>Add a track using its queue button.</p>
              )}
            </>
          )}
        </aside>
      )}
      <PlayerBar
        onShuffle={() => {
          const queue = session?.queue;
          if (queue?.length)
            void playTrack(queue[Math.floor(Math.random() * queue.length)]);
        }}
        track={currentTrack?.title ? currentTrack : null}
        playing={isPlaying}
        position={position}
        volume={volume}
        queueOpen={queueOpen}
        canGoBack={Boolean(session?.history.length)}
        canGoNext={Boolean(session?.queue.length)}
        onPrevious={() =>
          session?.history[0] && void playTrack(session.history[0])
        }
        onNext={playNext}
        onToggle={togglePlayback}
        onSeek={seekTo}
        onVolume={setVolume}
        onQueue={() => setQueueOpen((open) => !open)}
        onLike={() => currentTrack && void toggleLike(currentTrack)}
        liked={liked.some((item) => item.id === currentTrack?.id)}
      />
      {authMode === "login" && !user && (
        <LoginModal
          onClose={() => setAuthMode(null)}
          onSignup={() => setAuthMode("signup")}
          onSuccess={onAuthenticated}
        />
      )}
      <audio
        ref={audioRef}
        onError={() => {
          toast.error(
            "This audio could not be loaded. Choose another track or retry playback.",
          );
          if (!room && sessionRef.current?.isPlaying) handlePlaybackFailure(undefined, true);
        }}
        onEnded={() => void playNext()}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
      />
    </main>
  );
}
