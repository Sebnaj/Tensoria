# Tensoria v0.32e — controlled execution, algebra, and internationalization

Based on the **v0.32d** source tree; retains the stable v0.31d worksheet layout/rendering changes.

## Most important behavior: errors stop execution

- **Run All / Execute All** evaluates calculation cells in order, stopping on the *first* error. It never retries that cell or executes subsequent calculation cells during the failed run. Earlier successful results remain available and the subsequent cells are marked stale in the UI.
- **Run Cell / ⌘Enter** now advances to the next cell **only after successful engine completion**. On failure the original input cell remains selected, its error is shown inline, the worksheet scrolls to it and the cursor is placed at the end of the source. Ordinary Enter still inserts a newline.
- **Stop Calculation** remains available. A new **maximum execution time** setting under Settings → Calculations (default **180 seconds**, adjustable **30–1800 seconds**) terminates the **isolated Node engine process** when the overall request exceeds the limit. It is not a cooperative per-operation cancellation: the kernel must be restarted/rebuilt after a timeout; no automatic retry takes place.
- The bridge sends optional per-cell progress events and includes explicit `halted` and `failedIndex` fields in its final response. Duplicate execution is blocked while another request is busy.

## New / improved algebra

- `solve([x+y=3,2*x-y=0],[x,y])` supports **two nonsingular linear equations in two distinct unknowns**. It tracks symbolic determinant nonzero conditions and rejects singular/nonlinear systems. This is **not** a general nonlinear system solver.
- `isolate(eq,diff(B(t),t))` works for affine equations in a tracked arbitrary-function derivative, with nonzero coefficient conditions. Existing single-variable `solve`, linear isolation and quadratic fallback remain.
- `subs_equiv(lhs=rhs,expr)` performs bounded algebraic-equivalence matching of whole scalar expressions and surviving scalar subexpressions, including e.g. `subs_equiv(x+y=H,y+x)` and `subs_equiv(x^2=U,x*x)`. This is not arbitrary canonical pattern matching. `subs` and `subs_simultaneous` remain supported.
- `collect` already accepts arbitrary functions/derivatives as targets, and `normal`, `cancel`, `factor` retain their prior supported transformations with domain restrictions. These are not complete Maple-level simplifiers.

## Persistent cell result references

- Outputs now offer **Copy Cell Reference**, which copies a form such as `outputid(c_ca5165d661b9483c9341ab405f2987af)`.
- The reference is anchored to the cell's immutable UUID, not its position. Inserting/reordering cells does not retarget it. Referenced cells must exist, have valid results, and be up to date; otherwise an explanatory error is produced. `output(1)` remains the existing ordinal-based alternative.
- These references are stored as ordinary source text and do not require an incompatible `.tw` format change.

## Languages

- Settings → General → Language now includes **Español**, **English**, **Français**, **हिन्दी**, and **system automatic**.
- The French/Hindi translation is an **unreviewed first pass** for main UI labels, control names, navigation and a large portion of the Help catalog. Some secondary strings and command descriptions still fall back to English. Scientific terminology in these two languages has not been reviewed by native speakers.
- All mathematical commands, symbolic names, runtime definitions, and `.tw` data remain language-independent and unchanged.

## Validation and limits

Automated regressions include:
- two-by-two scalar linear systems with symbolic coefficients, determinant restrictions and singular-system rejection;
- derivative isolation and simultaneous/equivalence-aware substitutions;
- immutable cell references even after inserting another cell and after snapshot restoration;
- an entire ten-cell worksheet where cell 4 is malformed and cells 5–10 **are never run**;
- source-level checks for error focus/caret, UI language selectors and execution timeout wiring;
- existing tensor, curvature, session, Bianchi and renderer source regressions.

**Not validated on this Linux build host:** the actual AppKit/SwiftUI build in Xcode, caret/focus interaction, trackpad performance, visible translations, and timeout UI behavior. Swift files were syntax parsed; engine tests ran under Node. User acceptance on macOS remains essential.

**Postponed:** reviewed French/Hindi translations, chalkboard texture, abstract-mode tensors, Windows/Linux web adaptation, and the comprehensive mathematical audit required for v1.0.
