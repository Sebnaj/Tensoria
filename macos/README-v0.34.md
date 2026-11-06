# Tensoria v0.34 — Geometry audits

Open `Tensoria.xcodeproj` on macOS. This version builds on v0.33 and adds `checkgeometry()`, `checkmetriccompatibility()` and `checkriccisymmetry()` with documentation and exact-reference tests. See [RELEASE-v0.34.md](RELEASE-v0.34.md) for tested formulas, precise scope and caveats.

Engine verification on Linux: `node geometry-audit-034-test.cjs`. Full regression: run each root-level `*test.cjs` using Node 22.

Xcode compilation and graphical performance require validation on macOS.
