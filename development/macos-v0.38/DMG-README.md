# Tensoria macOS v0.38 — Apple Silicon DMG (checkpoint 01 preview)

The `package-dmg.sh` script is run **only** inside the isolated `development/macos-v0.38/.preview/` tree after `node development/macos-v0.38/build.cjs`. It creates an ad-hoc signed `Tensoria.app` with a bundled arm64 Node runtime, followed by `Tensoria-v0.38-arm64-unsigned.dmg`, `hdiutil verify` and a SHA-256 checksum.

This package includes the v0.37 experimental verification feature plus the v0.38 checkpoint 01 bounded symbolic simplification changes. **It is not a complete v0.38 release**: checkpoints 02–06 and real-user Mac acceptance remain pending. This is a test installer for early mathematical review.

GitHub Actions on `macos-15` (Apple Silicon) builds and uploads the `.dmg` and checksum as downloadable artifacts. It does not merge anything into `main`.

**Security/distribution:** ad-hoc signed, not Apple Developer ID signed or notarized. macOS Gatekeeper may warn. The included Node runtime may require a portability/licensing audit before public distribution. Intel builds are intentionally deferred.

Commands from repo root:

```bash
node development/macos-v0.38/test-algebra.cjs
node development/macos-v0.38/build.cjs
bash development/macos-v0.38/.preview/package-dmg.sh --preflight
bash development/macos-v0.38/.preview/package-dmg.sh
```

Do not treat CI success as a substitute for installing and opening the DMG on a real Mac.
