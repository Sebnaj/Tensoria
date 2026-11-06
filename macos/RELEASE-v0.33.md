# Tensoria v0.33 — Conservative algebra and research workflow

Based on v0.32e. **Not a stable v1.0 release.** This is a source-code Xcode project; it has not been compiled on macOS in this environment.

## New commands (component-based worksheets)

- `assume(x,positive);` accepts the explicit labels `positive`, `negative`, `nonzero`, `real` for an unassigned scalar symbol. These are *user-provided assumptions*, not proofs. They are stored per worksheet in its symbolic snapshot. Inconsistent sign declarations are rejected.
- `assumptions();` reports the recorded declarations.
- `clearassumptions();` discards them.
- `simplify(abs(x));` / `simplify(sqrt(x^2));` use positive or negative declarations **only for the exact supported scalar shapes**. `sqrt(x^2)` is simplified to `x` if x is positive, and to `-x` if x is negative. No universal inequalities, interval arithmetic, or automatic tensor simplification is claimed.
- `part(expr,[1,2]);` extracts a branch of the **canonical engine expression AST**, not necessarily the source-text AST. Position numbering: binary operators 1 = left and 2 = right, unary 1, calls and lists use 1-based argument indices.
- `replacepart(expr,[1],newExpr);` explicitly replaces one branch (maximum depth 24), returning the rewritten scalar expression. **No equivalence is asserted**; the operation intentionally changes mathematics.
- Assignment to a symbol with an active assumption is refused. Clear assumptions before redefining it.

## Algebra Trail usability

- The existing Algebra Trail displays executed input and result pairs; v0.33 adds actions to create a new cell with either the original input or returned result. These actions do not execute the new cell automatically.
- Historical transformations remain worksheet result records, **not** hidden step-by-step CAS trace or a full symbolic provenance graph.

## Persistence and execution

- Existing `.tw` symbolic snapshots are forward-migrated with an empty assumption map, without forcing recalculation.
- New assumptions are persisted and restored.
- Changing assumptions is a structural symbolic operation for dependency tracking; rebuild/affected-cell handling should be tested in Xcode.
- All existing execute-all safety and component-mode constraints remain, including the reservation of `g` for the active metric and abstract algebra being deferred to a separate module.

## Explicitly out of scope (still pending before v1.0)

- General multivariate polynomial factorization and unrestricted pattern matching;
- Automatic rewriting of arbitrary nested expressions using assumptions;
- Trigonometric identity proof under complex domains or constrained branch conditions;
- General-purpose `solve`, differential-equation solver, or symbolic tensor simplifier;
- Independent mathematical reference audits for full Kerr, Vaidya, LTB and Szekeres metrics;
- Full on-device performance profiling and Xcode UI compilation;
- Chalkboard texture, abstract tensor module, Levi-Civita/Hodge and web port.

## Verification

- All 23 available `*test.cjs` files pass in Node 22, including new v0.33 assumption, expression navigation and snapshot tests.
- Swift syntax frontend parse passes; AppKit/SwiftUI type checking and runtime validation require Xcode on macOS.

## Suggested macOS acceptance checks

1. Execute `assume(x,positive);` and `simplify(sqrt(x^2));`: result should be `x`.
2. Execute `assume(x,negative);` without clearing: error and focus stays on failing cell.
3. Execute `clearassumptions();` and then `assume(x,negative);`.
4. Test `part(x+2,[1]);` and `replacepart(x+2,[1],y);` with the canonical expression ordering displayed.
5. Save/reopen a worksheet and confirm the assumption survives.
6. In Scientific Tools > Algebra Trail, use both new reuse actions; new cells should not execute automatically.
7. Re-run the FLRW/Kretschmann/Ricci/Einstein scrolling test, as well as multiple tabs and Execute All on first error.
