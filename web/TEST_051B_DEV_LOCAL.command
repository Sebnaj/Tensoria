#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
node test-all.cjs
printf '\nTensoria Web 0.51b DEV: all local regression tests passed.\n'
