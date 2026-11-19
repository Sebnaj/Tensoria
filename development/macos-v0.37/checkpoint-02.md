# Checkpoint 02 — Curvature invariant verification

Adds regression coverage that compares the existing `riccisquared()`, `weylsquared()` and contracted Bianchi checks on:

- 4D Minkowski: both squared invariants vanish.
- Unit 2-sphere: Ricci squared equals 2 and scalar curvature equals 2.
- Schwarzschild: Weyl squared has the invariant value `48*M^2/r^6` according to the existing sign and coordinate conventions.

This is **mathematical verification**, not a claim that the renderer always prints a canonical short expression. The existing long Schwarzschild expression remains a known limitation; the new `verifyzero` command can establish the corresponding residual is zero.

Run `node development/macos-v0.37/test-curvature.cjs` after the isolated preview is built. Large Kerr expressions remain constrained by the existing complexity bounds.
