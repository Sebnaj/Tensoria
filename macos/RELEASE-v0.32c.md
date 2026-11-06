# Tensoria v0.32c — Symbolic workflow and bilingual interface

Based on v0.32b, retaining the tested v0.31d scrolling/layout changes and v0.31b worksheet separation.

## User-facing changes

- **Help is no longer in the right inspector.** It is available directly next to Settings in the worksheet toolbar, in a separate searchable, scrollable panel with a Close button. The right inspector contains Metric, Symbols and Session only.
- **Settings → General → Interface language** offers System default, Español and English, persisted via `Tensoria.interfaceLanguage`. The toolbar, primary document menus, Settings labels, main Scientific Tools controls and selected command manual descriptions respond immediately to language changes. This is the **first localization pass, not a comprehensive translation**: some deeper labels, diagnostics and long-form documentation remain in English. Language does not translate commands, coordinates, tensor indices or `.tw` files.
- **Result actions:** Copy Expression, Copy LaTeX and Send to New Cell. The last action inserts an editable calculation cell after the source cell, without evaluating it, and invalidates saved symbolic state because cell indices have changed. It is unavailable during a running calculation or for multiline result text.
- **Help catalog:** includes selective expansion / targeted grouping and bounded Leibniz-product combining. Only the component-mode API is documented as implemented; abstract tensors and Verify Identity remain deferred.

## Engine changes, bounded scope

- `expand(expr,target)`: selective AST distribution over sums involving the target; size and power guards inherited from 0.32a. Output is normalized by the current core and may expand further than the user might expect. This is not a general partial expansion engine.
- `factor(expr,target)`: limited target-oriented polynomial grouping (uses `collect`); **does not guarantee irreducible polynomial factorization**.
- `combine(expr,productrule)`: recognizes a **simple two-summand product rule** for distinct declared arbitrary functions of one coordinate by checking the actual derivative for algebraic equivalence. No general reverse derivative recognition.
- Previous `collect`, `normal`, `cancel`, `subs`, `subs_simultaneous`, `numer`, `denom`, `coeff`, `simplification`, and `algebralimits` continue. Full arbitrary pattern substitutions and comprehensive high-order derivative rewriting remain future work.
- Algebra Trail includes `combine()` alongside other operations.

## Validation

- `swiftc -frontend -parse TensorWorksheetMac/*.swift` passed. **This is not an AppKit/SwiftUI typecheck or full macOS build.**
- New `algebra-032c-test.cjs` verifies algebraic equivalence of selective expansion and grouping, basic product rule, function-valued coefficients and normalization.
- Existing Node engine regressions (component tensors, Bianchi, metric metadata, snapshots, geometry and previous algebra) were executed and passed in the container.
- The new language selector and Help layout need visual verification in Xcode. Re-run the previously problematic FLRW / Kretschmann / Ricci / Einstein fast-trackpad scroll test. Check switching languages, sidebar width, and result-cell insertion before considering the release stable.

## Deliberately deferred

- The chalkboard texture, advanced abstract tensor module, general identity verifier, Levi-Civita/Hodge, full mathematical canonization and comprehensive bilingual diagnostics are not part of this update.
