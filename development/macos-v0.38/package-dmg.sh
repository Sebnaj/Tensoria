#!/usr/bin/env bash
# Experimental v0.38 macOS app + DMG. Run in the isolated .preview directory.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT="$ROOT/Tensoria.xcodeproj"
OUT="$ROOT/build"
DERIVED="$OUT/DerivedData"
if [[ ! -f "$PROJECT/project.pbxproj" ]]; then
 echo 'Missing Xcode project; run node development/macos-v0.38/build.cjs.' >&2; exit 1
fi
if [[ "$(uname -s)" != "Darwin" ]]; then echo 'DMG requires macOS.' >&2; exit 1; fi
for tool in xcodebuild hdiutil codesign lipo plutil ditto; do
 command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }
done
NODE_BIN="${TENSOR_NODE_BIN:-$(command -v node || true)}"
if [[ -z "$NODE_BIN" || ! -x "$NODE_BIN" ]]; then echo 'Node binary required to bundle runtime.' >&2; exit 1; fi
MACHINE="$(uname -m)"
if [[ "$MACHINE" != 'arm64' ]]; then echo "The v0.38 test DMG is Apple Silicon (arm64) only; detected $MACHINE" >&2; exit 1; fi
NARCHS="$(lipo -archs "$NODE_BIN")"
if [[ " $NARCHS " != *" $MACHINE "* ]]; then
 echo "Node runtime does not support native architecture $MACHINE ($NARCHS)." >&2; exit 1
fi
if [[ "${1:-}" == '--preflight' ]]; then
 echo "Preflight passed for $MACHINE with Node ($NARCHS). Not yet built."
 exit 0
fi
mkdir -p "$OUT"
xcodebuild -project "$PROJECT" -scheme TensorWorksheetMac -configuration Release -sdk macosx \
 -derivedDataPath "$DERIVED" -destination 'generic/platform=macOS' ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO build
APP="$DERIVED/Build/Products/Release/Tensoria.app"
[[ -d "$APP" ]] || { echo "Expected Tensoria.app not built" >&2; exit 1; }
EXECUTABLE="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP/Contents/Info.plist")"
APP_BIN="$APP/Contents/MacOS/$EXECUTABLE"
[[ -x "$APP_BIN" ]] || { echo "Missing app executable $APP_BIN" >&2; exit 1; }
APP_ARCHS="$(lipo -archs "$APP_BIN")"
if [[ " $APP_ARCHS " != *" $MACHINE "* ]]; then
 echo "App binary does not contain machine architecture $MACHINE ($APP_ARCHS)." >&2; exit 1
fi
mkdir -p "$APP/Contents/Resources/Runtime"
ditto "$NODE_BIN" "$APP/Contents/Resources/Runtime/node"
chmod 755 "$APP/Contents/Resources/Runtime/node"
RUNTIME_ARCHS="$(lipo -archs "$APP/Contents/Resources/Runtime/node")"
[[ " $RUNTIME_ARCHS " == *" $MACHINE "* ]] || { echo 'Runtime architecture mismatch' >&2; exit 1; }
cat > "$APP/Contents/Resources/Runtime/NOTICE.txt" <<'EOF'
Node.js and its dependencies retain their own licenses. A redistributable build
must contain all applicable license notices for the exact included runtime.
Ad-hoc signing is intended for testing, not Developer ID distribution.
EOF
# Ad-hoc sign nested executable first, then sign the app as a whole.
codesign --force --sign - "$APP/Contents/Resources/Runtime/node"
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict --verbose=2 "$APP"
STAGING="$OUT/staging"
rm -rf "$STAGING"
mkdir -p "$STAGING"
ditto "$APP" "$STAGING/Tensoria.app"
ln -s /Applications "$STAGING/Applications"
DMG="$OUT/Tensoria-v0.38-${MACHINE}-unsigned.dmg"
rm -f "$DMG"
hdiutil create -volname 'Tensoria 0.38' -srcfolder "$STAGING" -format UDZO -ov "$DMG"
hdiutil verify "$DMG"
shasum -a 256 "$DMG" > "$DMG.sha256"
echo "CREATED_DMG=$DMG"
echo "DMG_ARCH=$MACHINE"
echo 'Ad-hoc signed; not notarized. Test drag-to-Applications on a physical Mac.'
