# Tensoria macOS 0.51b — local source overlay

This development project is based on the **frozen 0.50 native source** and adds the same `algebra-051b.js` module used in Web 0.51b. Stable macOS 0.50 is **not modified**. This is not a DMG installer.

## Build locally, never on GitHub Actions

1. Check out branch `development/algebra-v0.51b` from `Sebnaj/Tensoria` on a Mac with Xcode installed.
2. Run `node development/macos-v0.51b/build.cjs` from the repository root. The builder checks and restores the exact 0.50/0.46LF source payload and creates an isolated `.preview/Tensoria.xcodeproj`.
3. Run `node development/macos-v0.51b/test-preview-051b.cjs`; on macOS the test also runs Swift syntax parsing.
4. Open the generated `.preview/Tensoria.xcodeproj` in Xcode, build and test the native application **locally**. The builder does **not** launch Xcode or create a DMG.

## Changes

- Adds bounded multivariate polynomial GCD, factorization, `apart`, `rewrite`, assumption combinations and display-only `cse`.
- Preserves original denominator conditions and supports migration of the 0.51 symbolic session fields.
- Adds actual cell Up/Down controls to the native SwiftUI worksheet. Moving a cell preserves its ID/source/results, invalidates the symbolic state, and marks stored results stale for **Run All**.
- The existing native Metric Studio already allows editing/replacing a saved custom metric, with automatic off-diagonal symmetry and invalidation on catalog changes. Built-in metrics remain read-only.
- Adds the new commands to the native command reference.

## Validation status

The **matching Web math engine** passed 202 algebra assertions and real-WASM geometry regressions. No native 0.51b Xcode build or DMG has been performed in this environment. SwiftUI runtime testing, Stop/recovery, custom metric replacement, and real macOS ↔ Web `.tw` exchange still require macOS acceptance tests. Do not replace the approved macOS 0.50 app until they pass.

No GitHub Actions builds were launched or enabled.
