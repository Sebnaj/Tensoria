# Tensoria 0.51b — implementation audit and acceptance gates

**Branch:** `development/algebra-v0.51b` (based on the separate, approved-in-development 0.51 branch; not merged into `main`).

## Features implemented

1. **Multivariate polynomial GCD:** bounded pseudo-remainder/primitive-part computation over rational coefficients with exact-polynomial division verification. It also finds common monomials and factors based on small rational/symbolic linear roots. No universal factorization or Gröbner-basis engine is claimed.
2. **Domain conditions:** original denominators are tracked through simplification, cancellation, partial fractions and explicit rewriting. The existing correctness checks reject unsupported algebraic rewrites.
3. **Partial fractions:** `apart(expr,x)` over Q[x] with distinct bounded rational roots and degree ≤6. Rational poles beyond the candidate search range are rejected. Repeated and irrational poles unsupported.
4. **Verified rewriting:** `rewrite(expr,lhs=rhs)` plus an extended `subs_equiv(lhs=rhs,expr)` use structural substitutions (including powers) and require the residual to be exactly divisible by the stated polynomial relation. This is not a theorem prover.
5. **Assumptions:** compatible `real` and `nonzero` assumptions can coexist; sign assumptions imply both. `sqrt(x^2)` becomes `abs(x)` for real x and ±x for signed x. No unrestricted complex branch transformations.
6. **CSE:** `cse(expr)` reports a repeated syntactic subtree (display only, no automatic worksheet assignment or speedup claim).
7. **Performance controls:** retains 0.51's per-kernel LRU normalization cache and finite polynomial term, degree, operation, and symbolic complexity limits. No new wall-clock speedup claim is made relative to 0.51.
8. **Web worksheets:** Up/Down controls preserve cell source/kind/ID; old symbolic state is cleared and results are marked stale. `output(n)` may change meaning after reordering; Run all is required.
9. **Web custom metric overwrite:** edit an existing user-defined metric while built-ins remain protected. A separate worker kernel validates the new geometry before committing; the active kernel/session is invalidated upon success.
10. **Native source overlay:** same mathematical module plus new SwiftUI cell Up/Down actions; native Metric Studio already supports editing custom metrics with symmetric off-diagonal entries.

## Test coverage

- 202 real-WASM assertions for domains, multivariate common factors, bounded factorization, partial fractions, assumptions, algebraic rewrites, incompatible cases, and 0.51 snapshot field migration.
- 7 real-Worker workflow checks: install custom metric, calculate flat scalar 0, change custom metric, invalidate old state, recalculate scalar 2, reject built-in overwrite, and reject asymmetric metric.
- Existing 0.51 algebra suite and Web 0.50 engine/portable regressions are retained and run by `node web/test-all.cjs`.
- No successful browser GUI validation: local browser address was blocked by environment policy.
- macOS 0.51b Xcode compilation, SwiftUI functionality, multi-hour Web workloads and real cross-platform `.tw` file exchange are pending. Swift source overlay is intentionally distinct from a compiled DMG.

## Deferred and design considerations

- Algebraic canonicalization (`tocanonical`) and abstract-index symmetry remain a future milestone; there is still no complete CAS factorizer, general multivariate GCD in arbitrary coefficient fields, general `apart` with repeated poles, or e-graph rewrite system.
- Domain conditions are encoded as nonzero expressions from the source, not a comprehensive semialgebraic solver. Branch-sensitive functions require more testing.
- Keep stable 0.50 as reference and compare benchmark time, memory and expression growth with future revisions. The earlier 0.51 benchmark reduced `expand` calls (8,277 → 415) for Schwarzschild Ricci-squared, but no universal speedup is implied for 0.51b.
- Neither GitHub Actions nor automatic GitHub builds are authorized for this development line; local builds only.
