# Checkpoint 06 — First Tensoria macOS 0.37 DMG

## Artifact goal
An experimental `Tensoria-v0.37-<architecture>-unsigned.dmg` containing:
- `Tensoria.app` compiled by Xcode for the current runner architecture;
- a bundled native-compatible Node.js runtime;
- an `Applications` shortcut for drag-to-install;
- SHA-256 checksum and successful `hdiutil verify`.

**This is not Developer ID signed or notarized.** Ad-hoc signing is for internal tests only. A DMG generated on ARM does not prove Intel support; each target architecture must be built/tested separately, and a portable Node runtime must be selected for redistribution.

## How it is generated
From repository root:

~~~sh
node development/macos-v0.37/build.cjs
bash development/macos-v0.37/.preview/package-dmg.sh --preflight
bash development/macos-v0.37/.preview/package-dmg.sh
~~~

Output: `development/macos-v0.37/.preview/build/Tensoria-v0.37-<architecture>-unsigned.dmg`.

GitHub Actions workflow `macos-v037-dmg.yml` runs the same isolated preview and publishes an Actions artifact when successful. **No installation on user's Mac is performed remotely.**

## Release blockers
- Real Mac acceptance test: mount DMG, drag app into Applications, start it and run sample calculations.
- Verify no external Node installation is required and no reliance on Homebrew shared libraries.
- Verify `.tw` compatibility, worksheet save/reload, custom metrics, stopping calculations and restoration.
- Verify on Intel and Apple Silicon separately.
- Apple Developer ID signing, notarization and licensing review are mandatory before frictionless public distribution.
- Explicit user approval required before merging into `main`.
