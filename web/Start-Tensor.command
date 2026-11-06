#!/bin/bash
cd -- "$(dirname -- "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo 'Install Node.js LTS for macOS from https://nodejs.org/en/download/ then try again.'
  read -r -p 'Press Return to close.'
  exit 1
fi
node server.cjs
