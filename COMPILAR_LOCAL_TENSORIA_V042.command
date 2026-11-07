#!/bin/bash
# Prepara y abre el proyecto SOLO en tu Mac; no inicia GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then echo "Instala Node.js para preparar Tensoria." >&2; exit 1; fi
if ! command -v xcodebuild >/dev/null 2>&1; then echo "Instala Xcode y selecciónalo en xcode-select." >&2; exit 1; fi
node development/macos-v0.42/build.cjs
node development/macos-v0.42/test-stability.cjs
PROJECT="development/macos-v0.42/.preview/Tensoria.xcodeproj"
test -d "$PROJECT"
echo "Listo. Se abrirá Xcode; selecciona My Mac y pulsa Cmd+R."
open "$PROJECT"
