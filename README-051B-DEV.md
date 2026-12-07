# Tensoria 0.51b — development branch

This branch contains the **0.51b algebra preview**, based on the approved 0.50 applications. It does not replace stable 0.50 or the archived 0.51 preview.

- **Web 0.51b:** [quick start and examples](web/README-051B-DEV.md). Start locally with `cd web && node server.cjs` and open <http://127.0.0.1:8765/>. Complete development ZIP available separately in the conversation distribution.
- **macOS 0.51b:** [local source overlay and build instructions](development/macos-v0.51b/README.md). Xcode compilation is required on your Mac. **No native 0.51b DMG has been produced or validated yet.**
- **Mathematics and release gates:** [0.51b audit](docs/ALGEBRA-051B-AUDIT.md).

Web tests: `cd web && node test-all.cjs` (202 dedicated algebra assertions, 7 Worker metric-workflow checks, and existing regression suites). No GitHub Actions builds have been triggered.

New algebra includes bounded polynomial GCD, rational factor cancellation, `apart`, verified `rewrite`, combined assumptions and display-only `cse`. Both application codepaths have cell-reordering support in this development branch; saved custom metric editing is available, with automatic symmetrization and conservative recalculation requirements. Full `tocanonical()` remains a separate future feature.
