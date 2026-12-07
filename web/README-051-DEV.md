# Tensoria Web 0.51 — experimental algebra preview

**Not a replacement for the approved Web/macOS 0.50 versions.** This is an additive symbolic algebra preview built on the frozen 0.50 engine. Launch with the same local Node.js server (`node server.cjs`), then open http://127.0.0.1:8765/.

## Changes in this preview

- `simplify` now preserves nonzero restrictions from the original denominators, including after substitution.
- `factor` recognizes differences of squares and perfect-square trinomials in several variables.
- `normal`, `cancel`, `simplify` and `fullsimplify` use bounded exact polynomial division for additional multivariate rational cancellations.
- `together(expr)` combines rational expressions; `horner(poly,x)` gives a nested polynomial form.
- `simplify(sqrt(x^2)+abs(x))` simplifies to `2*x` when `assume(x,positive)` is in force.
- `algebracheck` recognizes a common double-angle trigonometric equivalence.
- A worksheet-local, bounded backend normal-form memoization cache avoids repeated identical `expand()` calls. The cache is not part of saved `.tw` snapshots.
- High-degree expansion safety is applied to the new algebra commands.

## Try the new algebra

```text
simplify((x^2-1)/(x-1));          # x+1, with x != 1 recorded
cancel((x+y)/(x^2-y^2));          # 1/(x-y), original denominator != 0
factor(x^2-y^2);                  # (x-y)*(x+y)
factor(x^2+2*x*y+y^2);            # (x+y)^2
together(1/x+1/y);                # (x+y)/(x*y)
horner(2*x^3+3*x^2+4*x+5,x);
assume(x,positive);
simplify(sqrt(x^2)+abs(x));        # 2*x
```

## Scope and limitations

**General multivariate polynomial GCD is not yet implemented.** Only bounded polynomial exact division and specific factor patterns are added. This is not an e-graph or a general Mathematica `FullSimplify` implementation. `tocanonical()` remains a separate planned abstract-tensor feature. Domain assumptions for branches of complex logarithms and fractional powers are not generally supported. Keep old 0.50 backups; the preview is being validated.

Run `node tests/test-algebra-051.cjs` and `node test-all.cjs` locally. macOS uses the same `algebra-051.js` through the `development/macos-v0.51/` overlay builder.
