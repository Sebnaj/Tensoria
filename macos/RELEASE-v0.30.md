# Tensoria 0.30 — Corrective release

Based on the user-tested v0.29 source tree. This release fixes known usability issues and adds safeguards to the metric name.

## Changes
- Added a **real, tiled grayscale chalk-grain texture asset** (`ChalkGrain.imageset`), replacing nearly invisible procedural micro-scuffs. Cream input fields remain untouched. Must be visually checked on macOS.
- Added a clearly labeled **Close** button to Scientific Tools (`dismiss` action); Escape remains supported.
- Replaced fixed-size matrix parentheses/brackets with vector delimiters sized by the entire matrix using a layout overlay. Must be visually checked for 2x2 and 4x4 matrices.
- Removed the misleading `Ricci = g` preset from Verify Identity input fields. The explanatory text explicitly restricts it to the unit 2-sphere.
- Locked `g` to the active metric: blocks scalar/tensor definition, coordinate and function declaration under `g`; checks `g` directly only via indexed metric notation. The existing metric editor and `loadmetric()` remain supported.
- `symmetry(g,1,2)` / `checksymmetry(g,1,2)` explain the built-in metric symmetry; `antisymmetry(g,1,2)` reports a meaningful error.
- New **non-mutating** `checksymmetry(T,1,2)` and `checkantisymmetry(T,1,2)` checks, separate from the existing `symmetry`/`antisymmetry` commands that verify **and register** symmetries. Existing behavior is kept to avoid accepting unverified identities.

## Validation
- All 12 Node engine smoke/regression test scripts, including `tensor-v030-test.cjs`, pass on the supplied engine/runtime.
- Swift `-frontend -parse` passes on the three app Swift files.
- Complete SwiftUI type checking, Xcode build, asset catalog rendering, and macOS runtime visual testing **not performed** here; require Xcode on macOS.

## Known further mathematics
- `symmetry` and `antisymmetry` still validate component tensors before storing the relation; general *abstract tensor identity simplification* is not implemented. A declaration-only language, advanced multi-slot symmetries and safe general dummy renaming remain separate pending projects. No claim of these features in v0.30.
