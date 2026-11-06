# Tensoria v0.34 — Geometry verification and exact-reference regression

Based on v0.33. Source project for macOS; **not compiled or UI-tested in Xcode here**. This release does not claim that every spacetime metric is correct or that the symbolic CAS is complete.

## Added commands

- `checkmetriccompatibility();`: checks the Levi-Civita condition `∇_c g_ab = 0` over all independent `(a,b,c)` positions. Checks `n²(n+1)/2` positions for symmetric g, with explicit symbolic residuals on failure.
- `checkriccisymmetry();`: checks `R_ab - R_ba = 0` over all `n(n−1)/2` independent pairs.
- `checkgeometry();`: runs both checks above and summarizes their results. **It does not** check Einstein field equations, stress-energy conservation, metric signatures, coordinate-chart regularity, or full Bianchi identities.

These commands operate on the active metric. Failure to reduce a symbolic residual to zero is reported as **not verified**, rather than asserting that the mathematical identity is false. The full `checkbianchi()` and bounded `checkbianchi2()` commands remain independent, explicit operations.

The commands are reserved in function declarations and tracked as metric dependencies in worksheet metadata. Help includes entries and insertable examples in English, Spanish, French and Hindi (linguistic review still pending). Saved `.tw` formats are unchanged.

## Mathematical conventions and reference checks

Sign convention `(-,+,+,+)` for Lorentzian test metrics; curvature defined by
`R^a_{bcd} = ∂_c Γ^a_{db} − ∂_d Γ^a_{cb} + Γ^a_{ce}Γ^e_{db} − Γ^a_{de}Γ^e_{cb}`.
The added regression file `geometry-audit-034-test.cjs` checks:

1. Minkowski in Cartesian coordinates: `R = 0`.
2. Minkowski in spherical coordinates: `R = 0` (coordinate-invariance sanity check).
3. Unit 2-sphere: `R = 2` and `R^θ_{φθφ} = sin² θ`.
4. Schwarzschild: `R = 0` and `R_abcd R^abcd = 48 M²/r⁶` (the difference simplifies to zero).
5. Flat FLRW: `R = 6 (ä/a + ȧ²/a²)` and `R_tt = −3 ä/a`, under the code's curvature convention and `a(t)` assumed nonzero where the metric is nondegenerate.
6. `checkgeometry()` succeeds for sphere, Minkowski spherical, Schwarzschild and flat FLRW.
7. The 2-sphere satisfies both algebraic and differential Bianchi component checks.
8. Argument validation for audit commands and missing-metric errors.

Reference formulas are supplied explicitly and tested as algebraic residuals. No assertion of independent general geometric proof is made.

## Limitations and unfinished audits

- Existing `geometry-regression-v031.cjs` only tests **loading** of Kerr-form, Vaidya 2D sector, LTB 2D sector and Szekeres-like 2D sector. These are not tests of complete 4D Ricci/Einstein identities. Full independent Kerr/Vaidya/LTB/Szekeres audits remain pending and must not be described as passed.
- At coordinate singularities or degenerate metric parameter values, symbolic computations may require domain restrictions. `checkgeometry()` does not certify regularity everywhere.
- Equality checks depend on the current symbolic simplifier and may report unable to verify when a mathematically zero residual cannot be reduced.
- Native Xcode compilation, macOS scrolling/CPU behavior, Help localization, worksheet focus and session-save behavior remain to be verified on a Mac.

## Verification in this environment

- Node.js 22: **24/24** available `*test.cjs` suites completed successfully, including the new v0.34 suite.
- Swift source syntax: frontend parse only. Full AppKit/SwiftUI type checking is macOS-only.
- Zip integrity checked after packaging.

## Suggested macOS acceptance test

Execute each in an independent worksheet:

```text
loadmetric(sphere2);
checkgeometry();
RicciScalar();
```
Expected scalar curvature: `2`.

```text
loadmetric(schwarzschild);
checkgeometry();
simplify(kretschmann()-48*M^2/r^6);
```
Expected final result: `0`.

```text
loadmetric(flrwflat);
checkgeometry();
simplify(RicciScalar()-6*(diff(a(t),t,t)/a(t)+diff(a(t),t)^2/a(t)^2));
```
Expected final result: `0`.

Finally re-run the existing `Execute All` halt-on-error case, multiple-worksheet isolation, preferences and scrolling FLRW/Ricci/Einstein regression.
