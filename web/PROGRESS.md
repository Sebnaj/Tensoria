# Consolidated v0.9 checkpoint

Includes the requested five improvements plus the supplied multiple-worksheet patch workflow, migration, configurable shortcuts, explicit Save worksheet, cell insertion above/below and named/custom metrics. See README.md and WORKFLOW.md for current behavior; older checkpoints below describe prior releases.

# Local v0.7 checkpoint

Fixed numeric/named components and derivative components; persistent per-tab sessions; Command+Enter runs selected cell, Command+Shift+Enter resets and runs all. output(cell[,result]) recalls raw snapshots. Failed cells roll back. Edited/failed cells cannot provide recalled outputs until rerun. Source-only export/import; cell number follows current display order; max 2,000 cells. No dependency-aware automatic invalidation: saved results retain execution-time values.

Copy output under Copy LaTeX. Metric assumptions displayed at definition; downstream raw conditions retained. New session.js loaded in worker. UI retains outputs on add/delete and uses stable internal cell IDs.

Validation: 321 kernel/session assertions and 7 HTTP checks pass. Browser QA: both Meta shortcuts, all tensor example results, one metric condition, new cell preserving outputs, and output references. Mac hardware/Safari untested. Hosted version unchanged. Riemann/Weyl, native packaging and richer simplification remain future work.

# Local v0.6 checkpoint

New tensors.js extends the existing kernel; worker loads it after kernel.js. Fixed-position index syntax, 2–4D frames, rank1–4 nested arrays, Einstein sums, automatic slotwise raising/lowering, full symmetric metrics, Levi-Civita derivatives, restart alias and Greek rendering. 65 new tensor checks plus 217 previous checks. Geometry tests now restart between coordinate frames; formerly invalid full metrics are now supported.

Browser QA: example09 executes all six cells, displays Greek coordinates, tensor matrices, vector norm -1, zero static-vector derivatives, and tensor registry.

Full matrix inversion initially expanded diagonal Schwarzschild expressions excessively and hit WASM bounds; restored a specialized diagonal path. Regression geometries pass. General large symbolic matrices remain unvalidated. Source and kernel are local; hosted v0.4 remains unchanged.

# Local v0.5 checkpoint

Forked from hosted v0.4 source commit 758adb44d6dbc53d4cc58feaf74271f273a76392. Hosted version is unchanged.

Added multi-result percent history and a dependency-free Node localhost launcher. All 217 kernel checks passed, with 7 HTTP checks. Mac-specific launch remains untested on Mac hardware. Single-cell execution remains pending.

# Checkpoint — Tensor Worksheet v0.4 — 2026-11-03

## v0.4 delivered

- collect for polynomial expressions, equation members and lists. Single or ordered multiple symbol/function/derivative targets.
- Grouping persists in assignments and output; normal arithmetic may still expand it. General factored-expression preservation remains future work.
- Example 07 and command reference. Polynomial restrictions are explicit; no Laurent or nonpolynomial collection.
- Browser QA: example 07 renders grouped derivatives, preserves equation sides, and returns zero for equivalence and derivative residuals.
- 64 new checks (197 total), including exact identities, differentiation, substitutions, equation members, conditions and rejected inputs.

## v0.3 delivered

- Stored equations, lhs/rhs, linear isolate including function and derivative targets.
- Sequential and simultaneous rule lists, equation-side transformations, conditional-result provenance.
- Reject nonlinear targets and visible target-dependent denominators; retain nonzero coefficient conditions and reject substitutions into excluded branches. No exhaustive domain analysis or degenerate-branch solver.
- Example 06 verifies an acceleration-equation substitution with exact zero residual. Browser QA confirms outputs, condition display and distinct sequential/simultaneous results.
- 133 assertions: 32 original, 47 dependencies, 54 equations.


## Delivered in this milestone

- difalias(t,a), difalias([t,z],Phi), difalias([t,z],[Phi,L]). Bare names resolve to their declared function applications.
- Compact notation for declared functions and partial derivatives; Show function arguments switches to explicit notation. Plain text remains explicit for copy/paste.
- Sidebar lists declarations; new Function dependencies example and FLRW example using a directly.
- Coordinate substitutions recurse into tracked function arguments, including nested functions. This fixes the v0.1 silent error subs(t=x,Phi(t)) -> Phi(t).
- Differentiation uses the multivariate chain rule for general function arguments, including repeated arguments.
- Evaluated partial derivatives have a parseable representation D(f,[orders],[arguments]); this avoids confusing substitution into a derivative with differentiating a composed function.
- Reject declaration overwrites, coordinate/function naming collisions and late declarations that would reinterpret stored scalar expressions.
- Fix false engine errors for valid symbols containing "error", e.g. errorRate.
- 32 previous tests and 47 new assertions pass; browser checks verify declaration, compact/explicit display, transformed arguments and chain-rule output.

## Scope and semantics

This is an independent implementation inspired by the user's difalias workflow. The supplied Maple saved procedure was inspected but not completely decoded; exact Maple compatibility is not claimed.

Declarations are arbitrary functions, not formulas. Use restart() before changing dependencies or assigning an explicit formula to a declared name. Substitution replaces one exact symbol, function value or derivative; replacing Phi(t) does NOT automatically replace its differentiated occurrences. Coordinate substitution transforms the arguments of both function values and tracked derivatives.

The declared dependency table is not globally rewritten by subs: subs(t=x,Phi) returns a new expression, while the declared Phi remains Phi(t,...).

## Next priorities (not implemented)

3. Robust multivariate factor and assumptions-aware simplification.
4. Preserve factored expressions and retain engine objects to reduce text parsing; benchmark representative research workloads.
5. Selective cell reruns with dependency-aware invalidation.
6. Full metric matrices, Riemann/Weyl, covariant derivatives, custom tensors and contractions.
7. Offline browser use and native packaging remain future goals, explicitly deferred by user.

Current engine is still SymEngine 0.11.2 WASM from the previously documented distribution. This milestone makes no new speed or general-reliability claims.
