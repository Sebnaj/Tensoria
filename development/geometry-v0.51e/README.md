# Tensoria 0.51e — structural-geometry experiment

**Status:** development prototype, *not* an installable release. No GitHub Actions runs are configured or requested.

This branch inherits the opt-in alternative Ricci path from 0.51d and adds an independent JavaScript overlay:
`development/geometry-v0.51e/geometry-051e-experimental.js`.

### Features
- Detect connected components in the metric's structural nonzero pattern, even if blocks are not contiguous (as in Kerr's t/phi block).
- Invert each disconnected block separately; 1x1 and 2x2 blocks have exact closed formulas, while larger blocks use the original cofactor machinery within the smaller block.
- Preserve structural zeros in the inverse metric. No metric names are special-cased.
- Offer `christoffel_compact051e(i,j,k)`, an **opt-in** algebraically verified post-simplification experiment.
- Expose the detected blocks under `kernel.geometry.structural051e` for development inspection.
- Retain `ricci_trace051d(i,j)` and `scalar_trace051d()` from the earlier experiment.

**Limitations:** This first version does not add a persistent symbolic DAG or replace the global `norm()` expansion policy. The 0.51c default distribution is deliberately untouched. A heavy symbolic Kerr Ricci scalar and Kerr Kretschmann remain unverified. Domain-sensitive cancellation remains conservative. This is not a claimed performance victory until independently benchmarked.

### Run locally (no CI)
From the repository root (Node 22+):
```sh
node --check development/geometry-v0.51e/geometry-051e-experimental.js
node development/geometry-v0.51d/test-trace-051d.cjs
node development/geometry-v0.51e/test-structural-051e.cjs
cd web && node test-all.cjs
```
The 0.51e test harness loads both experimental overlays immediately before the `session` bridge module. The shipped Web/macOS applications remain on the approved 0.51c engine.

### Gates before app integration
1. Run the local exact tests and fix any failures.
2. Compare structural inverse, compactness and wall time against v0.51c on cold processes for Kerr and arbitrary metrics.
3. Add bounded memory/operation instrumentation.
4. Explore an expression DAG (not implemented here).
5. Only after mathematical and performance verification, port to the native macOS overlay and create a DMG locally, not through GitHub Actions.
