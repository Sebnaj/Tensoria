# Tensoria v0.51k — bounded factor sharing and auxiliary derivative rules

**Status: experimental, NOT a completed Kerr curvature solution.**

Branch: `development/geometry-v0.51k-factors`; stable v0.50 and v0.51j are unchanged. The JavaScript overlay is **not yet shipped in a DMG or the standard native engine**.

## Implemented

1. `factor-051k-experimental.js` extends the opt-in 0.51i/0.51j curvature overlays with bounded **Laurent monomial factor sharing** over finite additive expressions. No metric names or Kerr-specific formulas. It avoids expanding products, tracks original denominator exclusions even when the expression contains private TWJET identifiers, and only accepts a factorization when the *displayed* expression is shorter and the native representation has tightly bounded growth.
2. `geometry_mode051k(on|off)`: toggles the new factor sharing; enabling also enables its inherited 0.51j/0.51i geometry algorithms and invalidates curvature caches. Default is off.
3. `factorcompact051k(expression)`: opt-in explicit factor sharing for a scalar expression. This is NOT a general polynomial GCD or complete `factor()`.
4. `geometry_definitions051k([eqS,eqDD])`: binds explicit coordinate-algebra definitions of auxiliary scalar functions, replacing **first and second derivative jet values** in the experimental curvature pipeline without substituting their base symbols. This first milestone rejects mutually dependent/function-valued right-hand sides and cyclic definitions. Call it **after defining a compact metric**: the existing metric evaluator may expand functions when associated equations are assigned before the metric is constructed.
5. `geometry_stats051k()`: report applied reductions and experimental engine stats.

### Tested worksheet order

```text
difalias([r,theta],S);
difalias(r,DD);

# Define the metric FIRST using S(r,theta) and DD(r).
metric([r,theta],[[S(r,theta)/DD(r),0],[0,S(r,theta)]]);

eqS := S(r,theta) = r^2+a^2*cos(theta)^2;
eqDD := DD(r) = r^2-2*M*r+a^2;

geometry_mode051k(on);
geometry_definitions051k([eqS,eqDD]);
christoffel(1,1,1);
geometry_stats051k();
```

## Real SymEngine macOS tests

Workflow: `.github/workflows/geometry-v051k-tests.yml`.

**Passed:** two-sphere scalar is exactly equivalent to 2 after `trigsimp(R-2)`; the sample Kerr Christoffel expression is factored and verified by an exact symbolic residual `normal(X-Y)=0`; displayed expression shrank from **150 to 141 characters** (9 saved, not a speed benchmark); `S` and `DD` remain compact during a two-dimensional Christoffel calculation after registering auxiliary equations, and their first derivatives are substituted from those equations.

**Not passed:** full four-dimensional Kerr `ricci(1,1)` using the compact `S,DD` metric and registered equations stopped with

```
0.51i sum exceeded 18000 expression characters;
the calculation was stopped before another potentially expensive backend operation.
```

This is a controlled expression-budget failure rather than the previous WASM out-of-bounds trap in that particular run, but it is **not** a successful Kerr computation. The diagnostic step is explicitly marked `continue-on-error`; a green workflow does not mean Kerr passed.

## Remaining engineering work

- Introduce a native/shared expression DAG and identity-aware polynomial/auxiliary-definition reductions before the 18k guard, instead of raising memory limits.
- Test all independent Kerr Ricci components, scalar curvature, Kretschmann, and compare against analytical expressions with exact residuals (not only numerical samples).
- Complete Vaidya rational polynomial GCD cancellation, including conservative domain tracking.
- Add worker restart and snapshot recovery for actual WASM fatal errors.
- Evaluate cold/warm timing and peak memory against v0.51c, i and j.
- The existing v0.51k "Metric Studio" prototype lives on another independent branch and is **not** merged here.

No release packaging or DMG was produced.
