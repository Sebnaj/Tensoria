# Checkpoint 01 — Bounded rational simplification

**Experimental:** `algebra-038.js` extends `normalForm()` with an optional common-factor pass.

- Starts from the established v0.36/v0.37 rational result.
- Attempts common-factor extraction and a second rational reduction, within a 6000-character input cap.
- Accepts a candidate only when **shorter** and the existing exact symbolic residual simplifies to zero.
- Falls back to baseline output on any exception or inconclusive equality.
- Existing denominator tracking and worksheet domain conditions remain handled by the parent `normal/cancel` evaluation path. No rewriting of `sqrt`, `abs` or branch-sensitive exponents.
- Does not assert general multivariate GCD, canonicalization or solve general PDEs.

**Run:** `node development/macos-v0.38/test-algebra.cjs`.

The test compares baseline and preview outputs, checks residual equality for any changes, preserves nonzero conditions and requires Execute All to halt on division-by-zero.

**Pending:** verify that benchmark cases actually improve string length, and expand verified algebraic coverage; native Xcode acceptance required later. Do not merge into `main`.
