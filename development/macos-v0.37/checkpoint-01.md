# Checkpoint 01 — Algebra (experimental)

Introduces two *conservative, optional* scalar diagnostic commands:

- `verifyzero(f)` — reports **Verified** only when bounded rational simplification of f gives exactly zero.
- `verifyequivalent(f,g)` — checks whether the normalized scalar difference f-g is exactly zero.

If the residual is nonzero, the result says **Not verified**, never "mathematically false": simplifying expressions can be incomplete. Existing `simplify`, `normal`, and `cancel` stay unchanged. Domain assumptions and denominator conditions must be handled independently by the worksheet; zero residual does not automatically certify the validity of an identity at singularities.

This is a targeted verification tool rather than a general symbolic canonicalizer.

Run: `node development/macos-v0.37/test-algebra.cjs` after `node development/macos-v0.37/build.cjs`.
