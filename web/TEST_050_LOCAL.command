#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo 'Necesitas Node.js. Instálalo antes de ejecutar estas pruebas.' >&2
  exit 1
fi
node tests/test-integrity-050b.cjs
node tests/test-engine-050b.cjs
node tests/test-portable-050b.cjs
echo 'AUDITORÍA LOCAL Web 0.50 APROBADA (no incluye prueba visual de Safari)'
