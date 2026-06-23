# AniDL Local

A fast, polished YouTube download dashboard that runs entirely on your own computer. The interface is built with React, Vite, TypeScript, and Anime.js 4.5; the local download engine uses yt-dlp and FFmpeg.

![AniDL desktop interface](docs/preview.png)

## Highlights

- Analyze a YouTube link before downloading.
- Choose video quality and output as MP4, MOV, MKV, or WebM.
- Export audio as MP3, M4A, AAC, ALAC, FLAC, WAV, or Opus.
- Live progress, speed, ETA, queue, history, and system activity.
- Pause and resume on macOS/Linux; cancel on every supported platform.
- Adjustable parallel fragment connections for fast DASH/HLS downloads.
- Local settings, local history, and a configurable download folder.
- Anime.js 4.5 motion system with reduced-motion support.
- Backend binds only to `127.0.0.1` and rejects foreign browser origins/hosts.

> **Use responsibly:** download only videos you created, own, or have permission to save. AniDL does not bypass DRM, private videos, age gates, account requirements, or YouTube access controls.

## Quick start

### macOS

1. Install **Node.js 22.12 or newer**.
2. Unzip the AniDL folder.
3. Double-click **`start.command`**.
4. The first launch installs dependencies and the current official yt-dlp build, then opens AniDL in your browser.

If Finder will not execute the launcher, open Terminal in the AniDL folder and run:

```bash
chmod +x start.command
./start.command
```

### Windows

1. Install **Node.js 22.12 or newer**.
2. Unzip the AniDL folder.
3. Double-click **`start.bat`**.

### Linux

```bash
chmod +x start.sh
./start.sh
```

AniDL opens at `http://127.0.0.1:4318`. Keep the terminal window open while using the app; press `Ctrl+C` there to stop it.

The default destination is:

```text
~/Downloads/AniDL
```

You can change it from the Settings panel.

## First-run behavior

The launcher performs these steps automatically:

1. Installs the exact npm dependencies from `package-lock.json`.
2. Downloads the official yt-dlp nightly executable for your operating system, with stable-channel fallback.
3. Verifies the published SHA-256 checksum when release metadata is available.
4. Uses the FFmpeg executable supplied by the `ffmpeg-static` dependency.
5. Builds the production interface and starts the local server.

No AniDL cloud service is involved. “Local only” means the interface, queue, settings, history, and files stay on your computer. AniDL still connects directly to YouTube and its media/CDN servers to inspect and download the link you provide.

## Updating the media tools

YouTube changes frequently. Refresh yt-dlp with:

```bash
npm run update:tools
```

Then restart AniDL.

## Development

```bash
npm ci
npm run setup
npm run dev
```

Useful commands:

```bash
npm run typecheck   # strict TypeScript checks
npm run build       # production UI + server build
npm run check       # typecheck and build
npm start           # run production build and open browser
```

Vite runs the development UI on `127.0.0.1:4317` and proxies the API/WebSocket connection to `127.0.0.1:4318`.

## How it works

```text
Browser UI
  ├─ React components and Anime.js motion
  ├─ REST requests for analyze/settings/actions
  └─ WebSocket updates for jobs, history, and metrics
          │
          ▼
Local Express server (127.0.0.1 only)
  ├─ validates YouTube URLs
  ├─ manages a sequential download queue
  ├─ parses structured yt-dlp progress output
  ├─ persists settings/history under data/
  └─ launches yt-dlp + FFmpeg without a command shell
```

High-speed mode controls yt-dlp parallel fragment downloads. More connections can help segmented streams, but they cannot exceed your internet connection, YouTube's delivery speed, or disk performance. The default of 16 is intentionally aggressive; 8–16 is usually the best balance.

## Privacy and security choices

- Listens on loopback only; it is not reachable from other devices on your network.
- Checks HTTP Host, browser Origin, Fetch Metadata, and WebSocket Origin.
- Uses a restrictive Content Security Policy.
- Accepts YouTube/youtu.be URLs only.
- Spawns tools with argument arrays rather than shell command strings.
- Limits request and metadata output sizes.
- Does not import browser cookies or sign in to YouTube.
- Prevents the “open file” API from opening paths outside the configured download directory/history.

Do not reverse-proxy or expose port `4318` to a network or the internet. This is a personal local app and intentionally has no account system.

## Troubleshooting

**The app says yt-dlp is missing**

```bash
npm run setup
```

**A previously working link stops analyzing**

```bash
npm run update:tools
```

**Port 4318 is already in use**  
Close an older AniDL terminal window, or start on another port:

```bash
ANIDL_PORT=4320 npm start
```

**YouTube asks you to sign in or confirm you are not a bot**  
AniDL intentionally does not read browser cookies. Try another public video or wait before retrying.

**A format reports an unavailable quality**  
Analyze the link again. YouTube can change the formats available for a video between analysis and download.

**Windows pause button**  
Process-level pause/resume is available on macOS and Linux. On Windows, use Cancel and restart the download.

## Project structure

```text
client/                 React/Vite interface
server/                 Express, WebSocket, yt-dlp queue
scripts/install-tools.mjs
                        official yt-dlp installer/updater
docs/                   interface previews and concept art
data/                    local settings, history, and logs
tools/                   locally installed yt-dlp executable
dist/                    production build
```

The source code in this project is MIT licensed. Third-party projects retain their own licenses; see `THIRD_PARTY_NOTICES.md`.
