# Tensoria v0.31 — Workspace stabilization and geometry regression

## Implemented in source
- Removed the undeclared `.focused($focusedCell, equals: cell.id)` modifier in calculation cells. No `$focusedCell` remains in shipped Swift source.
- Removed **Verify identity** from the Scientific Tools interface. The experimental engine endpoint remains in the source but is not exposed through the application; it is not a validated feature.
- Preserved **History**, **Objects**, **Performance** and the visible **Close** button.
- Added `Tensoria.showLineNumbers` in Appearance preferences and a native AppKit line-number ruler for worksheet editors (off by default).
- Replaced fixed-width sidebar/inspector with a macOS `HSplitView` providing draggable separators, subject to minimum and maximum panel widths.
- Enlarged horizontal/vertical scroll capacity for raw and typeset results. Existing results remain untruncated; added native mappings for common LaTeX operators (`\otimes`, `\wedge`, `\langle`, etc.). No full LaTeX engine is claimed.
- Reduced per-expression lazy-tensor cache from 256 to 128 entries; expressions longer than 16,384 characters are not stored in this cache. Existing rank 5 eager / rank >=6 lazy evaluation remains unchanged.
- Restricted `symmetry()` and `antisymmetry()` to the planned **abstract-only** module: in component worksheets they now produce an explicit error. Use `checksymmetry()` and `checkantisymmetry()` to check concrete components without registering a new abstract identity.
- Preserved explicit `tensorproduct(...)` as the safe scoping boundary for independently contracted dummy indices. General automatic dummy-index alpha conversion of arbitrary products is **not yet implemented**; direct fourfold index use remains an error.
- Chalkboard texture unchanged/deferred at the user's request.

## Verification performed outside macOS
- Swift front-end `-parse` completed without syntax errors. **This is not an Xcode compilation.**
- Existing Node/SymEngine bridge suites pass after updating tests for the new component-mode symmetry policy.
- Geometry regression script `geometry-regression-v031.cjs`:
  - Schwarzschild: exact `scalar() = 0`.
  - Kerr-form (Boyer–Lindquist) metric: checks off-diagonal `g_{t phi}` *loading only*.
  - Vaidya two-dimensional null sector: `g^{vv} = 0`.
  - LTB two-dimensional sector: `g_{tt} = -1`.
  - Szekeres-style two-dimensional sector: `g_{tt} = -1`.
  These are **not** full Kerr/Vaidya/LTB/Szekeres Einstein-equation or curvature tests.

## Must verify on a Mac
1. Xcode build with no unresolved AppKit type-checking problems.
2. Line-number ruler visibility, alignment with wrapped lines, and behavior on scroll, insert and delete.
3. Panel resize handles and layout at minimum window width.
4. Large-matrix and large-expression output rendering and scrolling.
5. Regression for command shortcuts, metric editor, worksheet save/reopen, calculation and Markdown cells, and Scientific Tools.

## Remaining scientific work
- General safe renaming of dummy indices in arbitrary algebraic expressions (beyond `tensorproduct` and existing Einstein scoping).
- Comprehensive measured optimization of tensor memory/performance; current changes are bounded caching and scrolling, not a benchmark-backed rewrite.
- Full geometrical invariants/Einstein-equation tests on Kerr, Vaidya, LTB, Szekeres; full tensor-valued test fixtures required.
- Levi-Civita tensor vs density, volume form, Hodge dual in component mode (planned v0.32).
- Separate `load(abstract)` worksheet mode and formal abstract symmetry algebra (later versions).
