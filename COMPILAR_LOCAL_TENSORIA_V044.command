#!/bin/bash
# Tensoria v0.44: SOLO tareas locales; no llama a GitHub ni a GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Instala Node.js en tu Mac." >&2; exit 1; }
command -v xcodebuild >/dev/null 2>&1 || { echo "Instala Xcode y selecciónalo en xcode-select." >&2; exit 1; }
echo "Verificando identidades geométricas independientes (sin Xcode ni WASM)..."
node development/macos-v0.44/test-goldens-044.cjs
node development/macos-v0.44/test-notebooks-044.cjs
echo "Generando proyecto Xcode local..."
node development/macos-v0.44/build.cjs
echo "Ejecutando regresiones previas de estabilidad y algebra..."
node development/macos-v0.42/test-stability.cjs
node development/macos-v0.43/test-math.cjs
echo "Comprobando cargas rápidas de métricas en motor local..."
node development/macos-v0.44/test-runtime-044.cjs
PROJECT="development/macos-v0.44/.preview/Tensoria.xcodeproj"
test -d "$PROJECT"
echo "Tensoria 0.44 preparada localmente. En Xcode selecciona My Mac y pulsa Cmd+R."
open "$PROJECT"
