# Tensoria Web v0.2 — macOS v0.36 mathematical engine port

This build runs **the same JavaScript tensor/symbolic engine modules** bundled with Tensoria macOS v0.36, in a browser Web Worker. It does not run SwiftUI/AppKit or the macOS Node bridge. Core computations therefore follow the same implemented mathematical code, but the user interfaces are not yet identical.

## Ported mathematical modules
- Tensor kernel and component-index operations, raising/lowering, symmetry verification, curvature, Weyl and Bianchi
- algebra-032a, assumptions and part/replacepart (0.33)
- metric geometry audits (0.34)
- Ricci², Weyl², divergence, d'Alembertian, `savemetric` (0.35)
- geodesics, Lie derivative, Killing, parallel transport, deviation and covariant Laplacian (0.36)
- current session snapshot/version, guarded Execute All, condition tracking, algebra limits

## Browser workflows
- Preserved: multiple worksheets, IndexedDB local persistence, browser session restore, exports/imports, Stop via Worker termination, shortcut editing and workspace backgrounds
- Added: `savemetric()` persistence into the local library with case-insensitive duplicate rejection, stable cell references, result-to-cell actions, Help categories/search, scientific inspector, Verify Identity, browser Algebra Trail, provisional language selection, text cells, and native `.tw` import/export.

## Known differences from the Mac application
- Native macOS `.tw` import/export is included. Source and symbolic-state round-trips have been tested with the current shared engine, including a real v0.36 worksheet; full native Xcode and browser validation remain pending. Do not assume SwiftUI/AppKit window and menu parity.
- Help categories and search are implemented; French/Hindi UI translations remain partial, as they are in the source Mac build.
- Scientific inspector, Verify Identity and a cell-result Algebra Trail are available. They are browser-specific approximations, not identical to all native Mac tools; no full visual metric inspector.
- Big Kerr curvature operations can still trigger the symbolic complexity size limit. No general Maple-compatible factorization or ODE integrator.
- Worker cancellation terminates computation and restarts engine from the last saved session; it is not fine-grained cooperative interruption inside SymEngine.
- Browser execution on Windows and Linux still needs real-device testing.

## Run
Use `Start-Tensoria-Windows.cmd` on Windows or `Start-Tensoria-Linux.sh` on Linux (Node.js installed). Or `node server.cjs` and open http://127.0.0.1:8765/.

## Tests
Run `node test-all.cjs` (11 compatible suites). Historical v0.9 tests that assume unrestricted `g` definitions or the earlier kernel schema are preserved in `test-all-legacy-v09.cjs`, but are **not** valid regression expectations for the newer engine. Engine equivalence is tested at the symbolic runtime level; a browser-based GUI test pass is still required.
