#!/bin/bash
set -e
cd "$(dirname "$0")"

pause_on_error() {
  read -r -p "Press Enter to close…" || true
}
trap 'echo; echo "AniDL stopped because setup or startup failed."; pause_on_error' ERR

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 22.12 or newer is required. Install the current LTS release, then run this file again."
  pause_on_error
  exit 1
fi

if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22 || (a===22 && b>=12) ? 0 : 1)'; then
  echo "AniDL requires Node.js 22.12 or newer. Your version is $(node -v)."
  pause_on_error
  exit 1
fi

if [ ! -d node_modules ] || [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "Installing AniDL dependencies…"
  npm ci
fi

if [ ! -x tools/yt-dlp ]; then
  npm run setup
fi

npm run build
npm start
