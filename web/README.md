# Tensoria Web v0.2 — mathematical compatibility with Tensoria macOS v0.36

**Web preview, not a certified stable v1.0.** Runs locally on Windows, Linux and macOS using Node.js and the browser. No account or hosted backend is needed. The calculation engine modules are copied directly from Tensoria macOS v0.36 and execute in a cancellable browser Worker.

Start: Windows `Start-Tensoria-Windows.cmd` · Linux `Start-Tensoria-Linux.sh` · macOS `node server.cjs`.
Open http://127.0.0.1:8765/.

Includes tensor calculus through v0.36 (Weyl, GR operators, geodesics, Lie, Killing), Algebra Trail result reuse, Help categories, metrics library, saved sessions, web themes, basic language selection and `.tw` import/export.

See **README-WEB-PARITY.md** for the detailed feature and limitation matrix. Test with `node test-all.cjs`.

# Tensor Worksheet v0.9 local

A local browser worksheet powered by SymEngine 0.11.2 WebAssembly. This combined release includes the five requested improvements and the supplied worksheet-tab patch's workflow, plus configurable keyboard shortcuts and named metric presets. No Python runtime or npm packages are required. Start with START-HERE.md.

## What's included

- Indexed Riemann, Ricci, Einstein and Weyl tensors, scalar curvature, and the Kretschmann invariant. Numeric and coordinate-name components, raising/lowering and contractions use the existing tensor syntax.
- Geometry regression tests: flat spherical coordinates, unit sphere, FLRW, Schwarzschild and a non-diagonal flat metric; symmetries, contractions, metric compatibility, algebraic Bianchi identities, differential Bianchi identity on the sphere, and Weyl traces.
- Improved rational cancellation using common denominator factors and exact sparse polynomial division; targeted trigonometric identities; common-factor extraction. General multivariate factorization and assumptions-aware simplification remain incomplete.
- Conservative dependency tracking, outdated-result markers and Run affected. Structural changes, removed definitions, duplicate assignments and percent-history workflows may trigger a full rebuild.
- Multiple named worksheets, complete symbolic-session persistence, JSON export/import, a previous-save recovery copy and source-draft recovery.
- Save worksheet, configurable keyboard shortcuts, insertion above/below, and Popular metrics with user-defined named presets.

## Run locally

Extract the complete package. In Terminal, change into TensorWorksheet-v0.9 and run:

```sh
node server.cjs
```

The app opens at http://127.0.0.1:8765/ . Keep Terminal running. Control+C stops the server. The optional Start-Tensor.command launcher is also included. Keep the entire folder together. The server binds only to localhost and serves dist; calculations and worksheet persistence are in the browser. All WASM, typesetting, fonts and scripts are bundled for offline use after Node and the package are installed.

## Quick example

```text
loadmetric(schwarzschild);
Riemann{^t _r _t _r};
Ricci{_a _b};
Weyl{_t _r _t _r};
scalar();
cancel(kretschmann()-48*M^2/r^6);
```

The final expression returns zero. See CURVATURE.md for the sign convention. loadmetric initializes the coordinate frame; use restart before loading a preset with different coordinates. M remains symbolic unless assigned before loading the metric.

## Shortcuts and saving

Default Mac bindings: Command+Enter runs one cell, Command+Shift+Enter runs all, Command+Option+Enter runs affected cells, Command+Option+S saves, Command+J inserts above, Command+K inserts below, Command+Option+N opens a new worksheet. Control replaces Command on other platforms.

Keyboard shortcuts appears directly below Command reference. Bindings can be edited, captured from a keypress, disabled, or reset. Browser/OS-reserved combinations might never reach a web page; choose another binding in that case. Save worksheet writes a full session to this browser; Export creates a portable JSON file. Browser autosave is not a disk backup.

## Documentation

- START-HERE.md: launch, updating, migration, saving and recovery.
- TENSORS.md: component tensor syntax and limits.
- CURVATURE.md: indexed curvature, convention, examples and validation.
- WORKFLOW.md: dependencies, shortcuts, named presets and session semantics.

## Tests

Run `node test-all.cjs` in this folder. Tests use the same modules and real WASM engine as the worker. The validation log is included. Browser QA covers component output, dependencies, restoration, tabs, saving, shortcut remapping, cell insertion and custom metric persistence. Physical Mac/Safari testing has not been performed. No performance comparison with Maple or a native build is claimed.

## Limits

Dimensions 2–4; user tensor rank 1–4. Rank-4 tensors cannot receive a derivative slot through the public indexed syntax yet. Weyl is rejected in 2D, computed in 3D/4D. The connection is metric-compatible and torsion-free. No custom connections, tensor densities, integration, limits, general assumptions or complete Maple semantics. Polynomial cancellation has bounded work limits and is not a general multivariate GCD algorithm. Original denominator restrictions remain applicable; branch conditions are not exhaustively reconstructed after cancellation. The 30-second worker timeout remains. This version has not been validated for arbitrary research metrics.

## Architecture and provenance

`kernel.js` is the restricted expression parser and WASM bridge; `tensors.js` handles indexed components; `rational.js`, `algebra.js` and `curvature.js` provide the new calculations; `metrics.js` handles named presets. `session.js` tracks dependencies and serializes symbolic state without serializing WASM memory. `worker.js` executes off the UI thread. `storage.js` stores worksheets and recovery copies in IndexedDB. `migration.js` imports the supplied patch's source-only worksheet collection, retaining its original local storage.

WASM reports SymEngine 0.11.2. It was obtained from https://github.com/CrispStrobe/CrispCalc/tree/main/web on 2026-11-02. Sources/build recipes: https://github.com/CrispStrobe/math-stack-ios-builder and https://github.com/CrispStrobe/symbolic_math_bridge. Wrapper source previously inspected at d6aa6781ae7875d335b2a06f75cd43ea87f9efc3; the binary has additional functionality relative to that source, so a locally reproducible binary build is not claimed. Dependency notices and KaTeX licenses remain in dist/vendor. Own worksheet code is under AGPL-3.0; see LICENSE.
