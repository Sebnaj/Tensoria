# Tensoria 0.51j — canonical factor-preserving curvature, first milestone

**Branch:** `development/geometry-v0.51j-canonical` (based on `development/geometry-v0.51i-deps`).

**Status:** implemented opt-in overlay, with executed production-parser structural checks. The real frozen SymEngine WASM mathematical and performance tests are included but **not yet executed successfully in this branch**. **No GitHub Actions**, no published macOS/Web release and no DMG.

## Why this change

Benchmarks of v0.51i showed that caching can dramatically reduce symbolic backend calls but may produce larger unsimplified curvature expressions. Kerr `ricci(1,1)` failed at the 18,000-character guard under v0.51i, despite the older v0.51c engine computing that component exactly as zero. v0.51j addresses **expression growth before final Ricci assembly**, rather than raising memory guards.

## Delivered

- General metric-independent **factor-preserving rational collection**. The overlay groups scalar terms with the same factored denominator (including equivalent orderings of multiplication), combines their numerators, and avoids polynomial expansion.
- Exact common-factor extraction from products where it reduces the output size, e.g. `A*B + A*C -> A*(B+C)`, without expanding `A`.
- Shared geometric factors are discovered structurally from expression syntax, without recognizing the metric name or substituting Kerr formulas.
- Precedence-preserving scalar AST rendering avoids repeated unnecessary parentheses in large geometric factors.
- Source denominator exclusions are forwarded through Tensoria's `trackDenominators` before any cancellation. If such tracking is unavailable, the transformation is not applied.
- Rational collection is attempted **before** the original v0.51i expression-size guard when the uncollected sum is between 18,000 and 30,000 characters. The result must still fit the **existing 18,000-character budget**. The guard is not increased.
- Incremental Ricci assembly: group terms by contracted index, simplify/cancel local chunks, then assemble cross-index terms. Both direct-connection and connection-trace Ricci routes remain available through the inherited coordinate calculation manager.
- Only accept factorizations that produce shorter expressions than the true nonfactored result; avoid converting simple expressions into longer factored expressions.
- Small-expression simplification calls use a bounded complexity gate; large intermediate expressions are not automatically expanded. These heuristics are not yet optimized using real benchmark measurements.
- Metric-specific caches inherited from 0.51i remain isolated by metric object. Switching the 0.51j algorithm on/off clears dependent cached curvature. Reset and changed symbolic assumptions also invalidate cached algebraic state.

This is *not yet* a persistent native SymEngine expression DAG. Node handles, native expression interning, and a full symbolic cost optimizer are separate implementation steps.

## Experimental commands

The following are loaded **only** when the local Node runtime explicitly imports the experimental overlay. They are **not yet present** in the shipping Tensoria application.

```text
loadmetric(schwarzschild);
geometry_mode051j(on);
christoffel(2,1,1);
ricci(1,1);
RicciScalar();
geometry_stats051j();
geometry_mode051j(off);
```

The ordinary commands remain familiar. Legacy coordinate calculations remain available using `geometry_mode051i(off)` after switching off the v0.51j experiment.

## How to test locally (Node 22+, no CI)

From repository root:

```bash
git switch development/geometry-v0.51j-canonical

# Does not require SymEngine; actually executed successfully against
# Tensoria's production parser with a mocked symbolic backend:
node development/geometry-v0.51j-canonical/test-canonical-offline-051j.cjs

# Real frozen SymEngine WASM required; pending acceptance:
node development/geometry-v0.51j-canonical/test-canonical-051j.cjs

# Cold-process three-way comparison: original 0.51c path,
# dependency-only 0.51i, canonical+dependency 0.51j.
node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once

# Expensive bounded optional tests (each mode has its own process):
node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once --kerr
node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once --kerr-scalar
node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once --kretschmann
```

The benchmark writes `tensoria-051j-local-benchmark.json`, with timing, expression length, symbolic backend call counts, process memory and exact-verification status. **A failure, timeout, or inability to prove equivalence is not a passing result.**

The test setup deliberately imports 0.51i and 0.51j on the same 0.51c base runtime, without the preceding experimental d–h overlays, to avoid attributing unrelated differences to v0.51j.

## Verification performed

- JavaScript parsing: passed for v0.51j source and test scripts.
- Production parser structural tests: **executed and passed** in V8.
- Checks include repeated-denominator collection, literal positive/negative cancellation, commutative multiplication, preserved restrictions, extracting a common geometric factor, rescuing a deliberately oversized expression **without raising the 18k guard**, separate direct/trace Ricci chunk paths, and cache invalidation on mode switches.
- Production parser/serializer precedence: tests of subtraction, division, powers and trigonometric expressions passed numerical AST re-evaluation checks. These are supplementary structural checks, **not mathematical certification of GR curvature**.

### Gates before promotion to the ordinary engine

1. Real SymEngine exact equivalence tests for Christoffels, Ricci components, and scalar curvature on Schwarzschild, FLRW, off-diagonal 2D, and other metrics.
2. Repeat cold and warm timings with independent process memory limits. The new parser/canonicalizer introduces work; performance cannot be inferred from CAS call counts alone.
3. Kerr `R_{tt}` must return exactly zero without expression-guard failures.
4. Kerr `R` and Kretschmann must complete and agree with full analytical answers, not merely regular numerical samples.
5. If v0.51j regresses on common metrics or breaks difalias/domain behavior, refine or retain legacy fallback before integrating with Web/macOS. No release installer should be built or claimed correct until those gates pass.

## Source

- `canonical-051j-experimental.js`: optional algebra and curvature overlay.
- `test-canonical-offline-051j.cjs`: fast production-parser structural tests.
- `test-canonical-051j.cjs`: real-WASM exact curvature regressions.
- `benchmark-canonical-051j.cjs`: independent-process three-way performance benchmark.

No metric-dependent formula tables or special cases are introduced.
