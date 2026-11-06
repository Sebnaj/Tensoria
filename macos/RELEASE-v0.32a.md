# Tensoria v0.32a — Symbolic Algebra (incremental)

Base: validated v0.31d. No changes to tensor component interpretation, workbook layout, or math rendering.

## Available and improved commands
- `collect(expr,x)` and `collect(expr,[x,y])`: existing multivariate polynomial grouping; degree bounded.
- `factor(expr)`, `expand(expr)`, `simplify(expr)`: enhanced factor extraction and guarded expansion.
- `normal(expr)`, `cancel(expr)`: bounded normalization and rational cancellations. Explicit cancellations track exclusions from the original denominator (e.g. x-1 != 0), even when factors cancel. Not a complete rational canonicalizer for every multivariate case.
- `numer(expr)` / `denom(expr)`: numerator/denominator from the reduced rational representation.
- `coeff(expr,x,n)`: polynomial coefficient for nonnegative integer n.
- `subs(rule,expr)` / `subs([rules],expr)` / `subs_simultaneous([rules],expr)`: retained sequential and simultaneous substitution, including tracked function derivatives.
- `diff(expr,x)`, `D(f,[orders],[arguments])`: existing chain rule and commutation of mixed partial derivatives for smooth declared functions; no general inverse product-rule matcher is claimed.
- `simplification(none|basic|advanced)`: explicit `simplify` operation setting; required engine normalization remains active for arithmetic. No unsupported mathematical assumptions.
- `algebralimits(maxCharacters,maxTerms)`: bounded character and polynomial term counts; values 1,000–120,000 and 16–4,096.

## Important limitations
- The existing **Stop Calculation** interrupts the running engine by terminating its process; it is not cooperative cancellation or an automatic timeout. The next calculation restores the saved snapshot as supported by the existing app.
- `normal` may print a sum of negative powers instead of one fraction because the underlying SymEngine normalizes expressions.
- `factor` does not yet guarantee complete multivariate polynomial factorization; common factor extraction and SymEngine routines are available.
- `coeff` handles polynomial targets, not negative powers or nonpolynomial function arguments.
- `simplification(none)` preserves basic engine canonicalization and does not disable tensor definitions or metric verification.
- Full visual history and a broader independent mathematical reference suite are reserved for **v0.32b**.
- Chalkboard texture, Verify Identity, and abstract-tensor module remain deferred.

## Verification scope
Execute the supplied `algebra-032a-test.cjs` and all existing .cjs suites with Node. On Linux, only Swift syntax can be checked, not an actual macOS/Xcode build or native UI behavior.

- Existing v0.31d symbolic-state snapshots are migrated by supplying defaults for the new algebra settings after validating the original checksum.
