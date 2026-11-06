# Tensoria v0.32d — stability and workspace usability

Based on v0.32c; retains tested v0.31d scrolling/layout behavior, protected metric symbol, existing worksheets and persisted session format.

## User-facing changes

- **Workspace appearance:** Settings → Appearance → Workspace background offers **Forest green (default)**, **Cream**, and **White**. Saved in `Tensoria.workspaceTheme` via UserDefaults and updated live; this setting is independent of the existing **Cell background** preference. Green remains the initial theme and accent color. The native AppKit mathematical canvas switches to dark ink on light workspace backgrounds.
- **Help 2.0:** The separate Help sheet stays next to Settings. Its categories are at the top with jump navigation, localized Spanish/English category names, search, and return-to-top buttons. Selected documented commands have examples, which can be inserted into a new calculation cell without being evaluated automatically. Not all commands have examples yet.
- **Equation handling:** `solve(A*x+B=0,x)` now handles symbolic affine coefficients through the existing guarded `isolate` operation, returning the root with a recorded nonzero-coefficient condition; existing SymEngine solutions for nonlinear equations remain available. `isolate()` itself remains intentionally linear-only. Domain errors for substitution and rational cancellation are retained.
- **Compiler correction:** `TensoriaUILanguage.text` uses `isSpanish` internally; `spanish` remains as a compatibility alias. Avoids the parameter/function naming collision previously encountered during Xcode builds.

## Deliberately deferred

- Additional French and Hindi translations and a complete translation audit: deferred until before wider colleague testing; currently supported interface languages remain Spanish, English and System.
- Web/Windows/Linux port of the original browser version: postponed until the native first stable release is complete.
- Chalkboard texture: postponed; green is a solid default.
- General-purpose symbolic solve (transcendental equations, arbitrary nonlinear and systems), full canonical rational forms, visual transformation history, abstract tensor algebra, differential forms and Verify Identity: not claimed as implemented in this release.

## Validation executed in container

- `swiftc -frontend -parse TensorWorksheetMac/*.swift` passed; **no native macOS typecheck or Xcode/AppKit runtime test is available here**.
- All existing Node `.cjs` regressions plus `algebra-032d-test.cjs`, `appearance-help-032d-test.cjs` and `geometry-regression-v031.cjs` passed (21 test scripts in the validation run; one redundant regression was run twice).
- `solve(A*x+B=0,x)` -> `[-B/A]`, with `A != 0`; `solve(x^2-5*x+6=0,x)` -> roots 2 and 3.

## Suggested acceptance tests on Mac

1. Compile; confirm there is no `TensoriaUILanguage` naming collision.
2. Settings → Appearance: switch Green / Cream / White, inspect contrast in toolbar, left/right panels, matrices and mathematical output; close and reopen to confirm persistence. Test with input cell background Cream unchanged.
3. Open Help: use category navigation, search, insert an example, and return to top; verify that Help closes normally and no command is auto-executed upon insertion.
4. Algebra: `solve(A*x+B=0,x)` must expose `A != 0`, `solve(x^2-5*x+6=0,x)` should return both roots; ensure unsupported cases yield clear errors.
5. Re-run the FLRW/Kretschmann/Ricci/Einstein fast-trackpad scrolling test in **each** workspace theme. CPU should return to idle and no freeze should recur.
6. Create and switch several worksheets; confirm each document preserves symbolic definitions and restores after saving/reopening.
