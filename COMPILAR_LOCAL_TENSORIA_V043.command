#!/bin/bash
# Prepara y comprueba Tensoria exclusivamente en tu Mac. NO invoca GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Falta Node.js. Instálalo en tu Mac." >&2; exit 1; }
command -v xcodebuild >/dev/null 2>&1 || { echo "Falta Xcode. Instálalo y selecciónalo en xcode-select." >&2; exit 1; }
node development/macos-v0.43/build.cjs
node development/macos-v0.42/test-stability.cjs
node development/macos-v0.43/test-math.cjs
PROJECT="development/macos-v0.43/.preview/Tensoria.xcodeproj"
test -d "$PROJECT"
echo "Proyecto Tensoria v0.43 preparado; abriendo Xcode."
open "$PROJECT"
