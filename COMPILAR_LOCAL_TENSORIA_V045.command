#!/bin/bash
# SOLO MAC LOCAL — NO ejecuta GitHub Actions ni compila en servidores remotos.
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Falta Node.js en este Mac. Instálalo antes de continuar." >&2; exit 1
fi
if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "Falta Xcode (o xcode-select no apunta a Xcode completo)." >&2; exit 1
fi
echo "Tensoria v0.45: verificando curvatura numérica de referencia..."
node development/macos-v0.45/test-curvature-045.cjs
echo "Validando estructura de los diez notebooks..."
node development/macos-v0.44/test-notebooks-044.cjs
echo "Generando proyecto Xcode local v0.45..."
node development/macos-v0.45/build.cjs
echo "Verificando que Riemann por componente NO genere 256 componentes..."
node development/macos-v0.45/test-lazy-riemann-045.cjs
echo "Verificando regresiones locales previas..."
node development/macos-v0.42/test-stability.cjs
node development/macos-v0.43/test-math.cjs
echo "Comprobando motor matemático local (modo ligero)..."
if node development/macos-v0.45/test-engine-curvature-045.cjs; then
  echo "Pruebas del motor completadas."
else
  echo "AVISO: hay pruebas matemáticas pendientes o fallidas; se conservaron los detalles en .preview/performance-045.json." >&2
  echo "Xcode se abrirá de todas formas. Una prueba científica fallida no impide comprobar la compilación." >&2
fi
PROJECT="development/macos-v0.45/.preview/Tensoria.xcodeproj"
test -d "$PROJECT"
echo "Preparado. Xcode compilará en TU Mac. Selecciona My Mac y pulsa Cmd+R."
open "$PROJECT"
