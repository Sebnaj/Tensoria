# Curvature convention and validation

The implemented convention is

R^a_bcd = partial_c Gamma^a_db - partial_d Gamma^a_cb + Gamma^a_ce Gamma^e_db - Gamma^a_de Gamma^e_cb,

with Ricci_bd = R^a_bad and R = g^bd Ricci_bd. The unit two-sphere has positive scalar curvature R=2. This is the convention used in Sean Carroll's curvature notes: https://ned.ipac.caltech.edu/level5/March01/Carroll3/Carroll3.html . Slot order is fixed and explicitly shown; changing variance does not transpose slots.

For n>2, the all-lower Weyl tensor is

C_abcd = R_abcd - (g_ac Ricci_bd - g_ad Ricci_bc - g_bc Ricci_ad + g_bd Ricci_ac)/(n-2) + R (g_ac g_bd - g_ad g_bc)/((n-1)(n-2)).

## Commands

```text
loadmetric(schwarzschild);
Riemann{^a _b _c _d};
Riemann{^t _r _t _r};
Ricci{_a _b};
Einstein{_a _b};
Weyl{_a _b _c _d};
Weyl{_t _r _t _r};
scalar();
RicciScalar();
kretschmann();
cancel(kretschmann()-48*M^2/r^6);
```

`riemann(i,j,k,l)` returns R^i_jkl; `weyl(i,j,k,l)` returns C_ijkl. Indices start at 1. Their zero-argument forms return nested arrays. `components(...)` extracts arrays from indexed results. The scalar and Kretschmann commands return scalar expressions. Indexed tensors support existing variance changes, sums and contractions. Curvature names are reserved. They are derived from the active metric and cached until the metric is redefined.

Weyl is computed in dimensions 3 and 4; in 3D it is identically zero. In 2D the command reports that the n-2 formula is undefined. Public tensors retain the rank-4 limit, so a covariant derivative of a full rank-4 curvature tensor is not yet exposed through indexed syntax.

## Validation scope

The included checks verify flat spacetime in spherical coordinates, the unit sphere, flat FLRW, Schwarzschild and a non-diagonal flat 2D metric. They test Ricci contractions, antisymmetry in both lower index pairs, pair exchange symmetry, algebraic Bianchi identities, metric compatibility, Weyl traces, FLRW Weyl=0 and Schwarzschild Weyl=Riemann. Differential Bianchi identities are checked on the sphere. The independent Schwarzschild invariant is 48 M²/r⁶. These tests are regression evidence, not a guarantee for every symbolic metric.

## Simplification additions

`cancel(f)` combines rational expressions using shared denominator factors and attempts exact polynomial division by those factors. It avoids some excessive expansions from the earlier implementation. `trigsimp(f)` and `simplify(f)` try targeted sin/cos identities, tan=sin/cos and double-angle identities, then select a compact candidate. `factor_terms(f)` extracts common symbolic monomial factors; `factor(f)` also uses the bundled engine's available factorization. `collect` continues to group requested symbols, function values and derivatives.

This is not complete multivariate factorization, a general polynomial GCD solver, or a general domain/assumptions system. Radical, logarithmic and inverse-function branches are not rewritten through assumptions. Original expression domains remain applicable after algebraic cancellation.
