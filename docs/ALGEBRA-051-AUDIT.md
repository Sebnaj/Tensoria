# Tensoria 0.51 — algebra roadmap and release gates

The 0.51 development branch is forked from the approved Web/macOS 0.50 code. No stable 0.50 release is overwritten.

## Implemented and tested

1. **A / Domain-preserving simplification:** all scalar `simplify`, `normal`, `cancel`, `factor`, `trigsimp`, `fullsimplify`, and `together` commands track original nonzero denominators before evaluating the expression. Substitution into an excluded zero is rejected. Original algebra and tensor operations remain in place.
2. **B / Bounded multivariate algebra:** rational-polynomial exact division, recognized difference-of-squares and perfect-square factorization, and cancellation across several symbolic indeterminates. All adopted transformations are checked by the exact SymEngine backend. No general multivariate GCD is claimed.
3. **C / Efficiency:** bounded per-kernel `norm()` memoization using a WeakMap; the cache is not part of saved worksheet snapshots. Schwarzschild `riccisquared()` saw 8,277 → 415 `expand` backend calls and 8,433 → 571 total backend calls (single local Node 22 + WebAssembly execution; device-dependent times).
4. **D / Recursive assumptions:** positive and negative real-symbol rules are applied recursively to `abs(x)` and `sqrt(x^2)`. More general inequality and complex branch reasoning remains unsupported. `algebracheck` recognizes the sine double-angle case.
5. **E / Manipulation:** `together`, bounded `fullsimplify`, and `horner`. More extensive `apart`, generalized rule-rewriting, and CSE remain pending.

## Known and deferred

- **General polynomial GCD and factorization** are not implemented; exact division and specific patterns are a deliberately bounded first step.
- The optimization layer does **not** guarantee that every expression's displayed form is minimal. Internal geometry routines still may expand large expressions in their original algorithms.
- **Full `tocanonical`** and abstract-index canonicalization are not in this preview. They require a separate, mathematically sound design.
- Some branch-sensitive functions (`log`, fractional powers, `sqrt` of general complex expressions) still need a richer assumption model.
- The macOS 0.51 project is a source overlay; no new native build/DMG was produced here. Final Safari and native macOS UI tests are pending.
- Real macOS↔Web `.tw` interchange for 0.51 should be validated on both installed applications before calling the version stable.

## Verification and reproducibility

From `web/` run:

```sh
node test-all.cjs
```

The native 0.51 overlay is built locally with `node development/macos-v0.51/build.cjs` after obtaining the frozen 0.50 source payload (included on this branch). Do not enable an automatic GitHub Actions build.
