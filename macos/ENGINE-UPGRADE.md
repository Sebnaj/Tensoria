# Tensoria 0.16 engine upgrade

Source: user-supplied TensorWorksheet-Local-v0.9(1).zip.

Updated files: `kernel.js`, `session.js`, `tensors.js`. Added `curvature.js`, `metrics.js`, `algebra.js`, `rational.js`. All modules are loaded by `bridge.cjs` in their verified web-test order. Unmodified SymEngine JavaScript/WASM binaries remain bundled.

Native .tw documents have the same source/result structure as v0.15 plus the optional `symbolicState` JSON string. Existing .tw files without this field remain readable. After a new Run All, saved worksheets carry a v0.9 snapshot restoring prior symbolic definitions and output references on the next execution. To preserve the original engine checksum, the snapshot is transferred as an unchanged JSON string.

Commands: `loadmetric(schwarzschild);`, `Ricci{_a _b}`, `Weyl{_a _b _c _d}`, `kretschmann()`, `cancel(...)`, `trigsimp(...)`, `factor_terms(...)`. Built-in metrics available in the app menu **Popular Metrics**; import custom presets from JSON via **Popular Metrics → Import custom metrics (JSON)…**; the native menu exposes the imported preset names. Full graphical metric editing is not yet included. **Run Affected** executes dependents selected by the v0.9 session planner.

Only the engine was updated. Export, document management, native SwiftUI rendering, app icon, and packaging scripts remain from v0.15.

Note: the app has not been compiled under macOS/Xcode in this environment.


## v0.22 delta

- `tensors.js`: normal evaluation limit raised from rank 4 to rank 5.
- Higher-rank component operations are now serializable, bounded-cache lazy descriptors; `at()` evaluates only requested indices.
- Supported deferred operations include tensor products and contractions, component reordering, sums, scalar signs/division, index raising/lowering, covariant differentiation and (anti)symmetrization.
- `components()` now explicitly materializes lazy results with a 4,096 component guard.
- `tensor-rank-lazy-test.cjs` and `tensor-rank-session-test.cjs` cover the new rank policy and snapshot restoration.
- Engine, UI, file format, metric library and symbolic simplification otherwise unchanged.

Pending reminder: intrinsic symmetry metadata, Riemann/Bianchi identities and symmetry-based simplification are not yet implemented.

## v0.28 additions

- `checkbianchi2([maxPositions])`: differential Bianchi checker; default max 256, explicit maximum 4096.
- Canonicalized fixed component reads for verified intrinsic pair symmetries.
- `tensorproduct(A,B[, ...])`: separate Einstein contraction scopes for individually valid operands.
- `tensor-bianchi2-test.cjs` and `tensor-algebra-028-test.cjs` regression tests.
- No changes to the SwiftUI editor or `.tw` document format.
