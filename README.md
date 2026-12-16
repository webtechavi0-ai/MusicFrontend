# TwinSoul Music

The Next.js web client for the TwinSoul music API. It includes account access,
catalog search, playback, a personal library, playlists, and live listening rooms
with room chat.

## Run locally

Discover opens in guest mode. Sign in opens a modal; Sign up opens the full-screen account form. After authentication, the client uses the music API for playback, liked songs, history, recommendations, playlists, lyrics, and listening rooms. Discover loads songs and cover art from the music API in both guest and signed-in sessions. Live regional search uses the backend and places JioSaavn first for guests.

The discovery shelf and catalog client live in `app/_features/discovery`. The player, account form and room connection live in their respective feature folders. Shared track rows and icons live in `app/_components`.

1. Configure MongoDB in `MusicBackend` and run `npm run dev` there. Development mode allows the local web client on port 3001. For a remote API, include the exact frontend origin in that backend deployment's `CORS_ORIGINS` and redeploy/restart it. For the Docker Compose backend, set `NEXT_PUBLIC_API_URL=http://localhost:3005` and include the web origin in the backend's `CORS_ORIGINS`.
2. From this directory, install dependencies and start the frontend:

   ```bash
   npm install
   npm run dev
   ```

3. Open [http://localhost:3001](http://localhost:3001).

The client uses its own origin for API and socket connections by default. When running the backend on a separate origin, set `NEXT_PUBLIC_API_URL` in `.env.local` before starting or building the frontend. For example:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

The API URL is public browser configuration; do not put credentials or secrets
in `NEXT_PUBLIC_*` variables.

## Quality checks

```bash
npm run lint
npm run build
```
