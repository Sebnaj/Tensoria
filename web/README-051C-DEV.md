# Tensoria Web 0.51c DEV — General geometry optimization

**Development preview, not stable.** macOS and Web 0.50 remain the approved stable versions; 0.51 and 0.51b remain separate historical development branches. This build inherits all 0.51b algebra features and adds a general-purpose geometry layer. No Kerr-specific identities are injected.

## Quick start

1. Install Node.js LTS and extract the whole ZIP, preserving `dist/`, `server.cjs`, and the launch scripts.
2. In this folder run `node server.cjs` and open <http://127.0.0.1:8765/>.
3. In a worksheet cell, run:

   ```text
   loadmetric(schwarzschild);
   RicciScalar();
   kretschmann();
   ```

   Expected Ricci scalar `0`, and Kretschmann equivalent to `48*M^2/r^6`.
4. Export a `.tw` backup before working with important documents. Run all after redefining a metric or moving cells.

## What changed in 0.51c

- **Sparse Christoffel calculation**: discard zero inverse-metric entries and identically zero metric derivatives before symbolic multiplication.
- **Derivative memoization**: bounded, external WeakMap caches of geometric partial derivatives, reused within one metric without bloating `.tw` snapshots.
- **Direct sparse Ricci calculation**: skip products known to be identically zero; reuse symmetric Christoffel and Ricci components.
- **Ricci scalar contraction**: sum only nonzero inverse-metric coefficients, respecting Ricci symmetry.
- **Riemann component caching**: use last-index antisymmetry and zero-product pruning.
- **Kretschmann**: replace two dense full rank-4 variance transformations with an exact bivector-pair contraction, exploiting `R_abcd=-R_bacd=-R_abdc=R_cdab`. For 4D it works on the 6 antisymmetric index pairs rather than allocating a dense raised and lowered tensor. All results are calculated from the metric; no precomputed answers.
- **Bounded rational post-simplification**: combine identical-denominator summands, verify exact equivalence, then reduce factors. E.g. Schwarzschild produces the compact `48*M^2/r^6` result.

## Verified cases

The automatic 0.51c geometry tests check: Minkowski, unit sphere, Schwarzschild, Vaidya with dynamic mass, Reissner–Nordström with symbolic charge and mass, flat FLRW with arbitrary `a(t)`, and curved non-diagonal 2D metrics. The tests use real SymEngine WebAssembly and compare against exact analytic invariants. Existing algebra and Web Worker regressions remain active.

Run all:

```bash
node test-all.cjs
```

Run the benchmark after extracting versions 0.51b and 0.51c (three independent runs per case by default):

```bash
node benchmarks/compare-051c.cjs /path/to/Tensoria-Web-v0.51b-DEV /path/to/Tensoria-Web-v0.51c-DEV
```

Use `--stress` for bounded Kerr `RicciScalar()` and `kretschmann()` runs; a timeout means **not completed**, not a verified result. Each measurement starts in a fresh Node.js process.

## Important limitations

- General symbolic Kerr Ricci scalar and Kerr Kretschmann **are not yet demonstrated to finish**. `loadmetric(kerr)` and `ricci(1,1)` passing does not establish full Ricci-flatness.
- No full `tocanonical()`, arbitrary-metric block inversion replacement, general tetrad implementation, or automatic rewriting of field equations has been introduced in this iteration.
- The new Kretschmann algorithm computes a general Levi-Civita contraction in 2–4 dimensions; it does not return a known curvature invariant by metric-name lookup.
- Bounds on intermediate expressions and caches remain in place; difficult 4D metrics can still exceed available time or RAM.
- The macOS 0.51c version is a **local source overlay**. Native compilation, real Safari UI acceptance and Web↔macOS `.tw` interchange are still pending. No DMG or GitHub Actions build was initiated.

See `GEOMETRY-051C-AUDIT.md` for verification and benchmark methodology and `MANUAL.md` for the established command reference.
