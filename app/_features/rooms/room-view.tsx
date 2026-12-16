import { Cover } from "@/app/_components/tracks";
import { Icon } from "@/app/_components/icon";
import type { Track } from "@/app/lib/api";
import type { useLiveSession } from "./use-live-session";

export function RoomView({
  live,
  currentTrack,
  userId,
  onSearch,
}: {
  live: ReturnType<typeof useLiveSession>;
  currentTrack: Track | null;
  userId?: string;
  onSearch: () => void;
}) {
  const {
    room,
    presence,
    roomPin,
    roomPassword,
    roomCode,
    roomMessage,
    messages,
    setRoomCode,
    setRoomPassword,
    setRoomMessage,
    createRoom,
    joinRoom,
    rotateRoomPin,
    roomPlayback,
    copyRoomInvite,
    leaveRoom,
    sendRoomMessage,
  } = live;
  return (
    <section className="page-section room-page">
      <div className="page-heading">
        <span className="section-kicker">MUSIC SOUNDS BETTER SHARED</span>
        <h1>
          Listen together<span className="heading-dot">.</span>
        </h1>
        <p>Open a private room and let the same song find both of you.</p>
      </div>
      {!room ? (
        <div className="room-options">
          <div className="room-create-card">
            <div className="room-card-icon">
              <Icon name="room" size={22} />
            </div>
            <span className="section-kicker">START A ROOM</span>
            <h2>Set the scene.</h2>
            <p>
              Create a private listening room and invite people with a one-time
              code and PIN.
            </p>
            <button
              className="primary-button"
              onClick={() => void createRoom()}
            >
              Create listening room <Icon name="arrow" size={17} />
            </button>
            <small>Your room stays open for up to 12 hours.</small>
          </div>
          <form
            className="room-join-card"
            onSubmit={(event) => void joinRoom(event)}
          >
            <div className="room-card-icon muted">
              <Icon name="music" size={22} />
            </div>
            <span className="section-kicker">GOT AN INVITE?</span>
            <h2>Come on in.</h2>
            <p>Enter the room code and PIN someone shared with you.</p>
            <label>
              Room code
              <input
                autoComplete="off"
                maxLength={8}
                onChange={(event) =>
                  setRoomCode(event.target.value.toUpperCase())
                }
                placeholder="8-character code"
                required
                value={roomCode}
              />
            </label>
            <label>
              Room PIN
              <input
                autoComplete="off"
                inputMode="numeric"
                maxLength={8}
                onChange={(event) =>
                  setRoomPassword(event.target.value.replace(/\D/g, ""))
                }
                placeholder="8-digit PIN"
                required
                value={roomPassword}
              />
            </label>
            <button className="outline-button" type="submit">
              Join the room <Icon name="arrow" size={17} />
            </button>
          </form>
        </div>
      ) : (
        <div className="active-room-layout">
          <div className="active-room-main">
            <div className="active-room-banner">
              <div className="room-status">
                <span className="live-dot" /> ROOM IS LIVE
              </div>
              <div className="active-room-code">{room.code}</div>
              <p>Share your room code with someone you want to listen with.</p>
              <div className="room-invite">
                <div>
                  <small>ROOM CODE</small>
                  <strong>{room.code}</strong>
                </div>
                {roomPin && (
                  <div>
                    <small>ONE-TIME PIN</small>
                    <strong>{roomPin}</strong>
                  </div>
                )}
                <button
                  className="outline-button"
                  onClick={() => void copyRoomInvite()}
                >
                  Copy invite
                </button>
                {room.isHost && (
                  <button
                    className="subtle-button"
                    onClick={() => void rotateRoomPin()}
                  >
                    Regenerate PIN
                  </button>
                )}
              </div>
            </div>
            <div className="room-now-playing">
              <span className="section-kicker">
                ON THIS ROOM&apos;S TURNTABLE
              </span>
              <div className="room-track-display">
                <Cover track={room.currentTrack} className="room-track-cover" />
                <div>
                  <strong>
                    {room.currentTrack?.title ||
                      "The first song is yours to pick."}
                  </strong>
                  <span>
                    {room.currentTrack?.artist ||
                      "Choose a song from Discover or Search."}
                  </span>
                </div>
                <span
                  className={`room-play-indicator ${room.isPlaying ? "playing" : ""}`}
                >
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <div className="room-controls">
                <button
                  className="primary-button"
                  onClick={() =>
                    room.currentTrack
                      ? void roomPlayback(room.isPlaying ? "pause" : "play")
                      : currentTrack
                        ? void roomPlayback("set_track", currentTrack)
                        : onSearch()
                  }
                >
                  <Icon name={room.isPlaying ? "pause" : "play"} size={16} />
                  {room.currentTrack
                    ? room.isPlaying
                      ? "Pause for everyone"
                      : "Play for everyone"
                    : currentTrack
                      ? "Share what you're playing"
                      : "Find a song"}
                </button>
                <button className="subtle-button" onClick={() => onSearch()}>
                  Choose a different song
                </button>
              </div>
              <div className="room-member-list">
                <span className="section-kicker">LISTENING IN</span>
                {presence?.members.map((member) => (
                  <span className="room-member" key={member.id}>
                    <i className={member.online ? "online" : ""} />
                    {member.name}
                    {member.role === "host" && <small>HOST</small>}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="room-chat">
            <div className="room-chat-head">
              <div>
                <span className="section-kicker">THE SIDE CONVERSATION</span>
                <h3>Room chat</h3>
              </div>
              <button
                aria-label="Leave room"
                className="icon-button"
                onClick={() => void leaveRoom()}
                title="Leave room"
              >
                <Icon name="close" />
              </button>
            </div>
            <div aria-live="polite" className="room-chat-messages">
              {messages.length ? (
                messages.map((message) => (
                  <div
                    className={`chat-message ${message.senderId === userId ? "mine" : ""}`}
                    key={message.id}
                  >
                    <span className="chat-sender">{message.senderName}</span>
                    <p>{message.text}</p>
                    <small>
                      {new Date(message.sentAt).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </small>
                  </div>
                ))
              ) : (
                <div className="chat-empty">
                  <span>✦</span>
                  <strong>Say hello.</strong>
                  <p>Messages stay here while the room is open.</p>
                </div>
              )}
            </div>
            <form
              className="room-chat-form"
              onSubmit={(event) => void sendRoomMessage(event)}
            >
              <input
                aria-label="Write a room message"
                maxLength={500}
                onChange={(event) => setRoomMessage(event.target.value)}
                placeholder="Say something…"
                value={roomMessage}
              />
              <button
                aria-label="Send message"
                disabled={!roomMessage.trim()}
                type="submit"
              >
                <Icon name="send" size={18} />
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
