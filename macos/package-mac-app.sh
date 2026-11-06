#!/bin/bash
# Produce a Finder-launchable self-contained .app using Xcode and a local Apple Silicon Node runtime.
# Prerequisites for packaging: Xcode command-line tools and Node.js installed on this build machine.
# The packaged app does not need an external Node.js installation on the target Mac.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/build"
NODE="$(command -v node || true)"
if [ -z "$NODE" ] || [ ! -x "$NODE" ]; then
  echo "Node.js is needed ONCE for packaging. Install an arm64 Node.js binary, then retry." >&2
  exit 1
fi
if ! command -v xcodebuild >/dev/null 2>&1; then
  echo 'Xcode command-line tools are required.' >&2
  exit 1
fi
ARCH="$(uname -m)"
if [ "$ARCH" != "arm64" ]; then
  echo "This release's packaging script targets Apple Silicon (arm64), got $ARCH." >&2
  exit 1
fi
xcodebuild -project "$ROOT/Tensoria.xcodeproj" \
  -scheme TensorWorksheetMac -configuration Release -sdk macosx \
  -derivedDataPath "$OUT/DerivedData" \
  CODE_SIGNING_ALLOWED=NO build
APP="$OUT/DerivedData/Build/Products/Release/Tensoria.app"
if [ ! -d "$APP" ]; then echo "Expected app missing: $APP" >&2; exit 1; fi
mkdir -p "$APP/Contents/Resources/Runtime"
cp -L "$NODE" "$APP/Contents/Resources/Runtime/node"
chmod 755 "$APP/Contents/Resources/Runtime/node"
# Verify the bundled executable is arm64 (or universal), not an Intel-only copy.
if ! lipo -info "$APP/Contents/Resources/Runtime/node" | grep -q 'arm64'; then
  echo 'Node runtime lacks arm64 architecture.' >&2; exit 1
fi
# Some Node builds dynamically link third-party libraries. Warn so a portable binary can be used.
if otool -L "$APP/Contents/Resources/Runtime/node" | grep -E '/opt/homebrew/|/usr/local/' ; then
  echo 'WARNING: Node links to Homebrew libraries: the packaged app may not be portable.' >&2
  echo 'Use a self-contained official Node.js build for distribution.' >&2
fi
cat > "$APP/Contents/Resources/Runtime/NOTICE.txt" <<'NOTICE'
Node.js runtime is distributed under the Node.js license and the licenses of its dependencies.
See https://github.com/nodejs/node/blob/main/LICENSE for licensing details.
Before distributing this application, bundle the license texts for your particular Node binary.
NOTICE
codesign --force --sign - "$APP/Contents/Resources/Runtime/node"
codesign --force --deep --sign - "$APP"
echo "Created: $APP"
echo 'Launch it from Finder. For distributing to other Macs, proper Developer ID signing and notarization are recommended.'
