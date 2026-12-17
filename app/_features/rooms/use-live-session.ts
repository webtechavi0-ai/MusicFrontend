import { toast } from "sonner";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
  type Dispatch,
  type SetStateAction,
} from "react";
import { io, type Socket } from "socket.io-client";
import {
  API_BASE_URL,
  apiRequest,
  playbackPosition,
  type ListeningRoom,
  type PlaybackSession,
  type Track,
} from "@/app/lib/api";

interface SocketReply<T> {
  success: boolean;
  message?: string;
  data?: T;
}

interface RoomPresence {
  onlineCount: number;
  members: { id: string; name: string; role: string; online: boolean }[];
}

interface RoomMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
}

interface MusicSync {
  action: string;
  currentTrack: Track;
  isPlaying: boolean;
  position: number;
  playbackUpdatedAt?: string;
  serverTime?: string;
  revision: number;
  queue: Track[];
}

interface ConnectionOptions {
  token: string;
  audioRef: RefObject<HTMLAudioElement | null>;
  sessionRef: RefObject<PlaybackSession | null>;
  setSession: Dispatch<SetStateAction<PlaybackSession | null>>;
  setPosition: (position: number) => void;
  reportError: (error: unknown) => void;
}

export function useLiveSession({
  token,
  audioRef,
  sessionRef,
  setSession,
  setPosition,
  reportError,
}: ConnectionOptions) {
  const [room, setRoom] = useState<ListeningRoom | null>(null);
  const [presence, setPresence] = useState<RoomPresence | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [roomPin, setRoomPin] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [roomPassword, setRoomPassword] = useState("");
  const [roomMessage, setRoomMessage] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const roomId = room?.id;
  useEffect(() => {
    // Realtime is disabled when no backend socket URL is configured (e.g. Vercel).
    if (!token || !API_BASE_URL) return;
    const socket = io(API_BASE_URL, { auth: { token }, autoConnect: true });
    socketRef.current = socket;
    socket.on("connect", () => {
      if (!roomId) return;
      socket.emit(
        "room:join",
        { roomId },
        (
          reply: SocketReply<{ room: ListeningRoom; presence: RoomPresence }>,
        ) => {
          if (!reply.success || !reply.data) {
            toast.error(reply.message ?? "Couldn't join the live room.");
            return;
          }
          setRoom(reply.data.room);
          setPresence(reply.data.presence);
          setPosition(reply.data.room.position);
          const audio = audioRef.current;
          if (
            audio &&
            audio.dataset.trackUrl === reply.data.room.currentTrack?.url
          ) {
            audio.currentTime = reply.data.room.position;
          }
        },
      );
    });
    socket.on("connect_error", (connectError: Error) =>
      toast.error(connectError.message, { id: "room-connection" }),
    );
    socket.on("music:sync", (sync: MusicSync) => {
      const existing = sessionRef.current;
      if (existing && sync.revision <= (existing.revision ?? -1)) return;
      const updated: PlaybackSession = {
        currentTrack: sync.currentTrack,
        isPlaying: sync.isPlaying,
        position: sync.position,
        playbackUpdatedAt: sync.playbackUpdatedAt,
        serverTime: sync.serverTime,
        revision: sync.revision,
        queue: sync.queue,
        history: existing?.history ?? [],
      };
      sessionRef.current = updated;
      setSession(updated);
      if (roomId) return;
      setPosition(playbackPosition(updated));
      const audio = audioRef.current;
      if (audio && audio.dataset.trackUrl === sync.currentTrack?.url) {
        audio.currentTime = playbackPosition(updated);
      }
    });
    socket.on("music:queue", (update: { queue: Track[]; revision: number }) => {
      const existing = sessionRef.current;
      if (existing && update.revision < (existing.revision ?? -1)) return;
      const updated = {
        ...(existing ?? {
          currentTrack: null,
          history: [],
          isPlaying: false,
          position: 0,
        }),
        queue: update.queue,
        revision: update.revision,
      };
      sessionRef.current = updated;
      setSession(updated);
    });
    if (roomId) {
      socket.on(
        "room:sync",
        ({ room: updatedRoom }: { room: ListeningRoom }) => {
          setRoom((existing) =>
            existing
              ? { ...updatedRoom, isHost: existing.isHost }
              : updatedRoom,
          );
          setPosition(updatedRoom.position);
          const audio = audioRef.current;
          if (
            audio &&
            audio.dataset.trackUrl === updatedRoom.currentTrack?.url
          ) {
            audio.currentTime = updatedRoom.position;
          }
        },
      );
      socket.on("room:presence", (update: RoomPresence) => setPresence(update));
      socket.on("room:chat:message", (message: RoomMessage) => {
        setMessages((existing) => [...existing.slice(-99), message]);
      });
      socket.on("room:closed", () => {
        setRoom(null);
        setPresence(null);
        setRoomPin("");
        setMessages([]);
        toast.success("The listening room has been closed.");
      });
    }
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    roomId,
    token,
    audioRef,
    sessionRef,
    setSession,
    setPosition,
  ]);

  async function roomPlayback(
    action: string,
    track?: Track,
    seekPosition?: number,
  ) {
    if (!room || !socketRef.current?.connected) {
      toast.error("The live room is reconnecting. Please try again in a moment.");
      return false;
    }
    return new Promise<boolean>((resolve) =>
      socketRef.current!.timeout(7000).emit(
        "room:playback:update",
        {
          roomId: room.id,
          action,
          ...(track ? { track } : {}),
          ...(seekPosition === undefined ? {} : { position: seekPosition }),
        },
        (
          timeout: Error | null,
          reply?: SocketReply<{ room: ListeningRoom }>,
        ) => {
          if (timeout || !reply?.success || !reply.data) {
            toast.error(reply?.message ?? "Room playback couldn't be updated.");
            resolve(false);
            return;
          }
          setRoom(reply.data.room);
          setPosition(reply.data.room.position);
          const audio = audioRef.current;
          if (
            audio &&
            audio.dataset.trackUrl === reply.data.room.currentTrack?.url
          ) {
            audio.currentTime = reply.data.room.position;
          }
          resolve(true);
        },
      ),
    );
  }

  async function createRoom() {
    try {
      const response = await apiRequest<{
        data: { room: ListeningRoom; password: string };
      }>("/music/rooms", token, { method: "POST", body: {} });
      setRoom(response.data.room);
      setPosition(response.data.room.position);
      setRoomPin(response.data.password);
      setMessages([]);
      toast.success("Your listening room is open. Share the code and PIN.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      const response = await apiRequest<{ data: { room: ListeningRoom } }>(
        "/music/rooms/join",
        token,
        {
          method: "POST",
          body: { code: roomCode.trim(), password: roomPassword.trim() },
        },
      );
      setRoom(response.data.room);
      setPosition(response.data.room.position);
      setRoomPin("");
      setMessages([]);
      setRoomCode("");
      setRoomPassword("");
      toast.success("You're in. Your listening room is ready.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function rotateRoomPin() {
    if (!room?.isHost) return;
    try {
      const response = await apiRequest<{
        data: { room: ListeningRoom; password: string };
      }>(`/music/rooms/${encodeURIComponent(room.id)}/password`, token, {
        method: "POST",
        body: {},
      });
      setRoom(response.data.room);
      setRoomPin(response.data.password);
      toast.success("A new one-time PIN is ready to share.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function leaveRoom() {
    if (!room) return;
    try {
      await apiRequest(
        `/music/rooms/${encodeURIComponent(room.id)}/leave`,
        token,
        { method: "POST", body: {} },
      );
      setRoom(null);
      setPresence(null);
      setRoomPin("");
      setMessages([]);
      toast.success("You left the listening room.");
    } catch (requestError) {
      reportError(requestError);
    }
  }

  async function sendRoomMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = roomMessage.trim();
    if (!room || !text || !socketRef.current?.connected) return;
    socketRef.current.emit(
      "room:chat:send",
      { roomId: room.id, text },
      (reply: SocketReply<undefined>) => {
        if (!reply.success)
          toast.error(reply.message ?? "Your message couldn't be sent.");
      },
    );
    setRoomMessage("");
  }

  async function copyRoomInvite() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(
        `Room: ${room.code}${roomPin ? ` · PIN: ${roomPin}` : ""}`,
      );
      toast.success("Invite details copied.");
    } catch (copyError) {
      reportError(copyError);
    }
  }

  function resetRoom() {
    setRoom(null);
    setPresence(null);
    setRoomPin("");
    setRoomCode("");
    setRoomPassword("");
    setRoomMessage("");
    setMessages([]);
  }
  return {
    room,
    roomPin,
    roomCode,
    setRoomCode,
    roomPassword,
    setRoomPassword,
    roomMessage,
    setRoomMessage,
    presence,
    messages,
    createRoom,
    joinRoom,
    rotateRoomPin,
    leaveRoom,
    roomPlayback,
    copyRoomInvite,
    sendRoomMessage,
    resetRoom,
  };
}
