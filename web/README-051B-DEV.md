# Tensoria Web 0.51b DEV — first-use guide and technical scope

**Development preview, not a stable release.** Web 0.50 and macOS 0.50 remain the approved versions. No GitHub Actions builds are required. The calculation engine runs locally in a browser Worker backed by the frozen SymEngine WebAssembly binary.

## Start

1. Install Node.js LTS.
2. Extract the **whole** 0.51b Web ZIP (keep `dist/`, `server.cjs`, and the launchers together).
3. Run `node server.cjs` from the extracted folder, then visit <http://127.0.0.1:8765/>.
4. Create one calculation cell and enter `loadmetric(sphere2); RicciScalar();`. Expected result: **2**.
5. Export a `.tw` backup before using this development preview with important worksheets.

## Algebra added since 0.51

```text
cancel(((x+y)*(x+z))/((x+y)*(y+z)));
# (x+z)/(y+z), with the original denominator excluded

factor(x^2+3*x*y+2*y^2);
# (x+y)*(x+2*y)

apart(x/(x^2-1),x);
# Equivalent to 1/(2*(x-1)) + 1/(2*(x+1))

rewrite(x^4+2*x^2+3,x^2=y);
# y^2+2*y+3 (validated modulo x^2=y)

assume(x,real);
assume(x,nonzero);
simplify(sqrt(x^2)+abs(x));
# 2*abs(x) for real x

cse((x+y)^2+(x+y)^3);
# Displays reusable CSE1 expression (analysis only; no variable assignment)
```

- The polynomial-GCD implementation uses bounded exact rational arithmetic, pseudo-remainders, and factor checking. Not every multivariate polynomial can be factored.
- `apart()` currently handles **distinct rational poles** for univariate rational-coefficient polynomials (degree at most 6). Repeated poles, irrational poles, and parametric coefficients are rejected rather than guessed.
- `rewrite()` and extended `subs_equiv()` require a polynomially verifiable equivalence under a stated rule. They are **not** general rewriting engines.
- `cse()` is **display-only** and does not alter mathematical state or automatically accelerate tensor calculations.
- Existing expression and complexity limits still apply. `tocanonical()` is not implemented.
- Simplifications preserve restrictions from original denominators, including when factors cancel. Real/complex branch-sensitive identities remain conservative.

## Metric editing and cell movement

- Open **Metric Studio**, choose a **saved custom** metric, edit its components, then **Save**. Off-diagonal entries edited through the matrix automatically mirror to the transposed component. Built-in presets cannot be overwritten; clone them first.
- Saving a changed custom metric **invalidates previous results and symbolic state**. Use **Run all** to recalculate. Invalid, asymmetric metric replacements are rejected before committing.
- Use the **↑ / ↓** buttons in a worksheet cell header to move a cell without losing its source, kind or persistent ID. After moving, the old outputs are marked stale and **Run all** is required, because `output(n)` and definitions depend on execution order.

## Tests and limitations

- `node test-all.cjs` runs the frozen 0.51 algebra suite, **202 independent 0.51b mathematical assertions**, 7 real-Worker metric-edit workflow assertions, sphere/Minkowski/Kerr-load checks, and `.tw` import/export checks.
- Tests run against the actual SymEngine WASM, not symbolic mocks. Native macOS compilation, Safari testing, manual UI tests and real cross-platform `.tw` interchange remain release gates.
- An attempted headless Chromium test of the local Web UI in the development environment was blocked by its browser policy. This is **not** a passed UI acceptance test.
- Web 0.51b and macOS 0.51b are still previews. macOS 0.51b is a **source overlay**, not a compiled DMG.

See [the 0.51b audit](ALGEBRA-051B-AUDIT.md) and the stable [Web manual](MANUAL.md) for additional background.
