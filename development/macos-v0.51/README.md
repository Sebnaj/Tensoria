# Tensoria macOS 0.51 — experimental algebra overlay

This is a **development preview**, not a new signed/unsigned DMG release. macOS **0.50 remains the stable application**. The 0.51 algebra module is byte-for-byte identical to the module loaded by the Web 0.51 development preview.

## Build locally on a Mac

1. Check out the `development/algebra-v0.51` GitHub branch.
2. Ensure `development/macos-v0.50/` contains the frozen source-payload archive and build scripts from `release/v0.50-dmg` (this branch includes the required files).
3. From the root run `node development/macos-v0.51/build.cjs`, then `node development/macos-v0.51/test-preview-051.cjs`.
4. Open `development/macos-v0.51/.preview/Tensoria.xcodeproj` in Xcode, build and run locally. Do not overwrite the installed macOS 0.50 application.

The builder checks the SHA-256 of the frozen 0.46LF payload and overlays only `algebra-051.js`, the Node bridge module order, and version markers. No GitHub Actions build is required or enabled.

## Confirmed in Node/WASM

`cancel((x+y)/(x^2-y^2))`, `factor(x^2-y^2)`, `together(1/x+1/y)`, recursive positive assumptions, the domain conditions for `simplify((x^2-1)/(x-1))`, and Sphere/Minkowski geometry regressions.

## Not yet validated

Native Xcode compilation and a real macOS 0.51 DMG, exhaustive algebra over complex branches, general multivariate GCD, and a full end-to-end `.tw` interchange between both 0.51 applications.
