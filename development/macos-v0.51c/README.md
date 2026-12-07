# Tensoria macOS v0.51c — native source overlay

This is a **development source overlay**, not a finished macOS installer. It builds on the existing local 0.51b overlay and freezes 0.50 as the stable baseline.

The mathematical module `geometry-051c.js` is byte-identical to Web 0.51c's module. It optimizes arbitrary metric computations (sparse Christoffel/Ricci operations, bounded geometric derivative caching and exact bivector Kretschmann contractions) without hard-coding Kerr or any other metric.

## Build the isolated source project

From the repository root:

```bash
node development/macos-v0.51c/build.cjs
node development/macos-v0.51c/test-preview-051c.cjs
```

The script verifies and extracts the original frozen native source payload if required, then builds an isolated **source** project in `development/macos-v0.51c/.preview`. It **does not** compile an application, build a DMG, run GitHub Actions or overwrite the stable application. The SwiftUI cell-reordering controls and symmetric custom-metric editing from 0.51b are retained.

The browser mathematical engine can be regression-tested separately from the repo's `web/` folder using `node test-all.cjs`.

**Release gates**: native Xcode build, long-running workload cancellation, `.tw` round-trip with an installed macOS app, and manual macOS UI test are pending. Full Kerr Ricci and Kretschmann remain difficult stress benchmarks, not passed exact-output tests.
