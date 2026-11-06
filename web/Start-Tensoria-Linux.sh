#!/usr/bin/env sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
if ! command -v node >/dev/null 2>&1; then
 echo 'Node.js is required (https://nodejs.org/).' >&2
 exit 1
fi
( sleep 1; if command -v xdg-open >/dev/null 2>&1; then xdg-open http://127.0.0.1:8765/ >/dev/null 2>&1 || true; fi ) &
exec node server.cjs --no-open
