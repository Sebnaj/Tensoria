# Tensoria 0.51c — General-purpose geometry audit

**Scope**: additive JavaScript class layer on the unchanged 0.51b engine and frozen SymEngine WASM binary. No tensor sign convention or coordinate convention was changed.

## Mathematics

1. `G(a,b,c)` (Christoffel, torsion-free) evaluates only nonzero inverse-metric entries. Metric first derivatives are memoized with a per-geometry WeakMap cache. Its value is not serialized.
2. `R(a,b)` (Ricci) retains the current convention and evaluates only nonzero linear and quadratic connection terms. Symmetric indices share a cache.
3. `curvature()` contracts Ricci with the inverse metric using symmetry; zero entries are excluded before the calculation.
4. `riemann(a,b,c,d)` uses antisymmetry in its last two indices; the existing cache remains.
5. `kretschmann()` evaluates the exact bivector identity

   `K = 4 sum_{A,B,C,D} R_{AB} H^{AC} H^{BD} R_{CD}`

   where `A=(a<b)`, `C=(c<d)` enumerate antisymmetric pairs, `R_AB = R_abcd` (fully covariant), and `H^{AC} = g^{ac}g^{bd}-g^{ad}g^{bc}`. The `R_AB` matrix is computed lazily by lowering just the first index of the required Riemann components and using pair exchange/antisymmetry. This avoids constructing an entire rank-four tensor and raising four indices independently. In 4D, there are six bivector pairs and at most 21 distinct entries in the symmetric `R_AB` matrix. The first Bianchi identity provides further relations, but those are not exploited here.
6. The final bounded reduction recognizes additive rational expressions with identical denominators and passes the combined fraction through 0.51b's verified polynomial-GCD routine. It retains excluded-denominator conditions.

## Exact symbolic oracle targets

- Minkowski: `R=0`, `K=0`.
- Unit 2-sphere: `R=2`, `K=4`.
- Schwarzschild: `R=0`, `K=48*M^2/r^6`.
- Vaidya (ingoing): `R=0`, `K=48*M(v)^2/r^6`.
- Flat FLRW: `R=6*(a''/a+(a'/a)^2)` and `K=12*((a''/a)^2+(a'/a)^4)`.
- Reissner–Nordström: `R=0`, `K=48*M^2/r^6-96*M*Q^2/r^7+56*Q^4/r^8`.
- Two arbitrary curved 2D symmetric off-diagonal metrics: symbolic results and Riemann antisymmetry tested.
- Redefining an existing metric in the same kernel clears geometric caches; export/import does not serialize the external derivative cache.

## Performance benchmark protocol

Time the individual requested command after initialization using Node.js 22 and the real frozen SymEngine WASM. For reliable comparisons, run each version in a fresh process, several repetitions, report median and spread, and keep inputs/hardware identical. Compare time, peak process RSS, backend-call counts, expression length and result correctness. The interactive Web Worker Stop behavior requires a separate manual browser test.

The optimization is expected to be especially useful for Kretschmann and other curvature contractions; benchmark gains vary by metric and are **not universal**. Full Kerr Ricci and Kerr Kretschmann are separate bounded stress cases. In a 20-second, 512 MiB JS-heap 0.51c stress test, Kerr RicciScalar timed out, and Kerr Kretschmann was stopped by the existing 120,000-character symbolic expression guard. Neither is a passed full-invariant result.

## Known limitations and release gates

- An exact zero for an individual Kerr Ricci component does not prove all Kerr components vanish.
- No claim of completing the full symbolic general Kerr scalar or Kretschmann.
- The compact scalar-result improvement is domain-sensitive; original denominator exclusions are preserved.
- Cache memory is bounded per geometry. Large intermediate results remain guarded by the existing algebra work limits.
- No new assumptions are imposed to prove GR field equations or to make a metric Ricci-flat.
- Native macOS 0.51c compilation, Web UI acceptance, long-running curvature cancellation and cross-platform `.tw` round-trip are not yet verified.
