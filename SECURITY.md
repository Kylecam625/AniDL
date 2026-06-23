# Security model

AniDL is designed as a single-user, loopback-only application.

## Built-in protections

- The HTTP/WebSocket server binds to `127.0.0.1`, never `0.0.0.0`.
- Host, browser Origin, Fetch Metadata, and WebSocket Origin are checked against the local AniDL addresses.
- The interface is served with a restrictive Content Security Policy and anti-framing headers.
- Media URLs are restricted to an allowlist of YouTube hosts.
- yt-dlp and FFmpeg are started directly with argument arrays; AniDL does not build shell command strings from user input.
- JSON request bodies and command output are size-limited.
- Paths passed to the file-opening endpoint must be inside the selected download folder or match an item in local history.
- AniDL does not request or import browser cookies, credentials, or YouTube sessions.

## Important limitation

AniDL has no authentication because it is intended only for the person at the computer. Do not bind it to another network interface, expose it through port forwarding, or place it behind a public reverse proxy.

## Local data

Settings, history, and logs are written under `data/`. Downloaded media is written to the folder selected in Settings. Delete those files to remove the local records.
