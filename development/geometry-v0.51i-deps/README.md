# Tensoria 0.51i — dependency-driven coordinate curvature

**Branch:** `development/geometry-v0.51i-deps`  
**Status:** working experimental source + executed offline structural suite; **real SymEngine mathematical regressions and performance comparisons are prepared but not yet executed**.  
**GitHub Actions:** not used; no workflow configured for this branch.  
**Deployment:** no change to current macOS/Web build or the stable 0.50 / experimental 0.51c releases.

## Motivation

Most Tensoria users will use coordinate-basis curvature, not Cartan or a Newman–Penrose tetrad. We therefore bring the best feature of GRTensor's execution model—**compute dependencies once, then reuse them**—to ordinary commands rather than prioritize tetrad machinery.

The standard existing commands are intercepted *only when explicitly enabled*:

- `christoffel(i,j,k)` (the engine's existing command calls `G()`);
- `ricci(i,j)` (calls `R()`);
- `riemann(i,j,k,l)`;
- `RicciScalar()`, `scalar()`;
- `kretschmann()` continues using its existing sparse 0.51c wedge contraction but now calls the shared Riemann component provider.

No Kerr-specific formulas are hardcoded. Frame/Cartan commands still work independently.

## Implemented dependency graph

```
metric ------------------------------+------------------+
  |                                  |                  |
  +--> inverse                       |                  |
  +--> dg (metric derivatives)       |                  |
        |                             |                  |
        +--> lower Christoffels       |                  |
             |                        |                  |
             +--> ordinary Christoffels <---------------+
                    |                |
                    +--> Riemann     +--> connection traces
                    |                    |
                    +------> Ricci <-----+
                               |
                      inverse + Ricci --> Ricci scalar

          Riemann + metric/inverse --> Kretschmann
```

Evaluation is **lazy at component level**, not GRTensor-style eager computation of all tensor components. For instance, asking for `riemann(1,2,1,2)` computes only the needed Christoffels/derivatives and that Riemann component; it does *not* create a complete rank-four array.

### Performance work

1. **First-kind connection caching:** `Gamma_{a b c}= 1/2(d_b g_ac+d_c g_ab-d_a g_bc)`. All upper Christoffels can reuse the cached lower symbols and sparse inverse metric.
2. **Coordinate derivative cache:** one cache key for a metric derivative, reused in every downstream Christoffel. Derivatives of expressions independent of the coordinate are skipped without calling SymEngine. Arbitrary function jets (`TWJET`) still invoke Tensoria's chain-rule derivative.
3. **Sparse contractions:** exact-zero matrix entries are skipped in connection, Ricci scalar, and Riemann contractions. The scalar computes only independent Ricci components where the inverse metric is nonzero.
4. **Riemann → Ricci reuse:** when all relevant `R^c_{a c b}` terms have been cached by previous Riemann requests, `ricci(a,b)` contracts them directly rather than recomputing the Ricci formula.
5. **Two Ricci paths in the same component manager:** direct Christoffel formula for diagonal metrics, and connection-trace formula for non-diagonal metrics. Shared gamma/derivative caches mean no duplicate representation.
6. **Blockwise connection traces:** for disconnected small metric blocks, use `T_mu = (1/2) sum_B (d_mu det B)/(det B)`, avoiding unnecessary expansion of a full determinant.
7. **Controlled simplification:** short expressions may be simplified or factored through SymEngine without using the old `norm()->expand` pipeline. Long intermediates are not handed to unconditional factorization.
8. **Memory-aware cache:** metric-scoped LRU, max 700 entries, ~320,000 combined key/result characters, max cached result 9,000 characters. Evicted entries are recomputed if needed.
9. **Safe cache invalidation:** fresh metric object creates a fresh cache; `assume(...)` and `clearassumptions()` clear any cached expressions that may depend on different simplification assumptions. A failed computation is never cached.
10. **Diagnostics:** hit/miss counts, derivative calls, first-kind connection computations, Ricci backend selection, CAS calls, skipped terms, largest intermediate string, evictions, and cache size.

**Important limits:** Bounded JavaScript expression lengths cannot protect memory allocated *inside* a native SymEngine WASM call. A metric may still be slower with the new backend; no performance improvement is claimed without benchmark results. This is a shared string-level expression cache, not yet a native expression DAG.

## Experimental commands

```text
loadmetric(schwarzschild);
geometry_mode051i(on);          # enable opt-in dependency backend

christoffel(2,1,1);
ricci(1,1);
riemann(1,2,1,2);
RicciScalar();
kretschmann();

geometry_cache051i();          # inspect cache reuse
geometry_dependencies051i();   # see registered dependencies
geometry_clearcache051i();     # clear calculated components
geometry_mode051i(off);         # return to original backend
```

These commands are implemented in the local test harness only; they are not available in the distributed macOS/Web application yet.

## How to test locally — NO GitHub Actions

From the repository root (Node.js 22+):

```bash
git switch development/geometry-v0.51i-deps

node --check development/geometry-v0.51i-deps/dependency-051i-experimental.js
node development/geometry-v0.51i-deps/test-dependency-offline-051i.cjs

# Real frozen SymEngine WASM required for the following:
node development/geometry-v0.51i-deps/test-dependency-051i.cjs
node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once

# Optional, expensive Kerr stress:
node development/geometry-v0.51i-deps/test-dependency-051i.cjs --kerr-spot
node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once --kerr
node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once --kerr-scalar
node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once --kretschmann
```

Each benchmark method uses a **fresh Node + SymEngine WASM process** to avoid warm-cache contamination. The benchmark excludes metric-definition time from curvature latency but reports result size, CAS calls, WASM allocation, RSS/JS heap, and warm behavior. Every result is separately compared against an expected analytical expression; only zero exact residual counts as a pass. Failed calculations are recorded as failures, never interpreted as zeros.

The benchmark writes `tensoria-051i-coordinate-benchmark.json` in the current directory.

## Validation performed in this branch

- JavaScript syntax checks: passed on the new experimental engine and test files.
- No-WASM structural suite: **executed and passed** in isolated V8. Confirms 0.51c fallback, metric derivative reuse, first-kind Christoffel caching, exact zero pruning, Riemann antisymmetry, Ricci-from-cached-Riemann contraction, metric replacement, explicit cache clearing, bounded LRU eviction, failure nonpoisoning, and assumption invalidation.
- The real frozen SymEngine WASM tests and cold-run timing have **not** been executed here. **No Kerr speedup or Ricci-scalar memory fix has been established.**

## Acceptance conditions for default-coordinate integration

1. All standard metric and arbitrary-function/jet regressions pass against the original engine.
2. Component-level Riemann and Ricci identities agree exactly (or prove with independent symbolic transformations).
3. Kerr `RicciScalar()` must return exact zero without WASM crash in a bounded independent process; Kretschmann must match its full analytic expression.
4. Measure statistically meaningful speed and peak memory changes vs the inherited legacy path. Do not promote a method that systematically regresses.
5. Validate tensor-index notation, geodesics, field equations, assumptions, notebook save/load, metric redefinition and `Run All`.
6. After successful verification, integrate the manager into Web and macOS and produce **one locally built** DMG for the final notebook test suite (without GitHub Actions).

## GRTensor reference

GRTensorIII's `grC_depends` dependency declarations, `grG_calcFlag`
calculation flags, and `gr_data` component storage are found in:

- https://github.com/grtensor/grtensor3src/blob/master/src/objects/tensors.mpl
- https://github.com/grtensor/grtensor3src/blob/master/src/cmd_sup.mpl
- https://github.com/grtensor/grtensor3src/blob/master/src/commands.mpl

We intentionally extend that idea with **lazy component evaluation and bounded memory**, rather than calculate every dependent tensor in full.
