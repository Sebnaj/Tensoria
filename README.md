# Tensoria

**Private development workspace** for the Tensoria symbolic tensor-calculus software.

## Current baselines

- **macOS**: v0.36 (native SwiftUI/AppKit, Xcode project under `macos/`)
- **Web**: v0.2 (browser/Web Worker, Node.js development launcher under `web/`)

The two platforms share the core **mathematical algorithms**, though they presently contain separate copies of their engine modules. They are **not yet a single shared build**. See `docs/ENGINE-CONVERGENCE.md`.

## Quick start

macOS: open `macos/Tensoria.xcodeproj` in Xcode and build the application.

Web: install Node.js, then run `node web/server.cjs` **from the `web/` directory** and visit <http://127.0.0.1:8765/>; or use the launcher appropriate to your operating system in `web/`.

**Browser font assets:** This source handoff intentionally excludes bundled font binaries. Before using the web UI with full math typography, restore the KaTeX font assets from your previously downloaded `Tensoria-Web-v0.2-mac-parity.zip` into `web/dist/vendor/katex/fonts/`. No other fonts need to be downloaded for the source review or the Node test suite.

## Tests

```bash
cd web && node test-all.cjs
cd ../macos && node gr-dynamics-036-test.cjs
```

The repository ships with GitHub Actions Node tests, but full GUI verification on macOS, Windows and Linux is still pending. Neither application should be called version 1.0 stable yet.

## Project policy

- Keep repository **private** until release, license audit and dependency review.
- Do not commit credentials, API tokens, user worksheets or personal data.
- macOS v0.36 source is currently the primary engine reference; web parity has to be tested after changes.
- External dependencies and licensing: see `web/THIRD-PARTY-NOTICES.md`, `macos/LICENSE`, and project LICENSE. The existing source includes AGPL-3.0 notices; no new relicensing is asserted.

