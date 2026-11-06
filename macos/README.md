# Tensoria v0.36

See [README-v0.36.md](README-v0.36.md) and [RELEASE-v0.36.md](RELEASE-v0.36.md) for new features, tests and limitations.

# Tensoria v0.35 — Component differential geometry and metric library

Built from the complete v0.34 macOS Xcode project. **Not compiled or UI-tested on macOS** in this environment.

## Mathematical additions

- Existing `Weyl{_a _b _c _d}`, `weyl(i,j,k,l)`, `checkbianchi()` and `checkbianchi2()` are **reused**, not duplicated.
- `riccisquared()` computes \(R_{ab}R^{ab}\).
- `weylsquared()` uses the curvature decomposition to compute \(C_{abcd}C^{abcd}\) in four dimensions; in three dimensions it returns zero as an algebraic identity. The 2D command explicitly rejects an undefined decomposition. It can exceed the underlying CAS expression limit on complex metrics.
- `divergence(T{^a ...})` contracts the Levi-Civita covariant derivative with the **first upper index**, for component tensors of rank 1–3. It is not a general abstract-index rewrite engine.
- `dalembertian(phi)` and `laplacian(phi)` both implement \(g^{ab}\nabla_a\nabla_b\phi\); on Lorentzian metrics this is the d'Alembertian, on Riemannian metrics the Laplace–Beltrami operator.
- `checkcontractedbianchi()` tests the n components \(\nabla_aG^a{}_b=0\) with symbolic residuals. Failure to reduce a residual is **not** a proof that Bianchi fails.

## Saving named metrics from a worksheet

```
metric([t,x],[-1,1]);
savemetric(flat2);
listmetrics();
```

A newly opened worksheet can then execute `loadmetric(flat2)` after the Swift app persists the result in `TensoriaCustomMetrics` UserDefaults. The metric includes its coordinate names, component formulas and declared arbitrary functions. The engine validates the metric before registering it, and the Swift app only persists definitions reported by **successfully executed** cells. Names are case-insensitively unique across built-in and custom metrics. `savemetric(FLAT2)` fails once `flat2` exists; there is **no overwrite** or auto-suffix. Names are checked before any change; maximum 100 custom metrics, 2–4 coordinates, and a 12,000-character metric expression. Existing GUI import/export and catalog editing remain available.

**Non-idempotent operation:** `savemetric()` intentionally fails when reexecuted after a successful save, including a subsequent Execute All. Use separate setup worksheets or remove the save command after the first successful registration. A restarted existing worksheet using a saved snapshot may retain an earlier catalog: open a new worksheet for an immediate fresh `loadmetric(name)` test.

## Mathematical reference tests

- Minkowski: Ricci² = 0, Weyl² = 0, \(\Box(t^2-x^2)=-4\).
- Unit sphere: Ricci² = 2, \(\Delta\cos\theta=-2\cos\theta\); contracted Bianchi holds; 2D Weyl² explicitly unsupported.
- Schwarzschild: Weyl² = Kretschmann = \(48M^2/r^6\).
- Symmetric and rank-2 metric inverse divergence test; uniqueness and Execute All stop-on-error tests.
- Prior regression suite includes Minkowski spherical, FLRW, Schwarzschild and session dependencies.

## Explicit limitations

- The existing Kerr stress test may still hit the 120,000-character expression limit. This release **does not claim** an optimized Kerr Kretschmann calculation, nor a validated Stop Calculation cancellation. The size-limit diagnostic now identifies the safety limit and distinguishes it from user cancellation.
- No independent 4D auditing of Vaidya, Kerr, LTB or Szekeres. No general Hodge dual, tetrads, ADM, Killing vector solver, or complete arbitrary tensor contraction engine is claimed.
- French and Hindi UI translations remain under review, with some native menus incompletely localized as previously reported.
- Native build and interactive usage require testing on macOS Xcode. Source `swiftc -frontend -parse` cannot perform SwiftUI/AppKit type checking.
