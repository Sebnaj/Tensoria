# Tensoria macOS v0.39 — unified mathematical and worksheet release

**Scope:** one integrated v0.39 release. No separately delivered v0.39a, b or c.

**Base:** `development/macos-v0.38b`. Experimental branch `development/macos-v0.39`. Never merge into `main` without explicit approval.

## 1. Symbolic algebra
- Strengthen `simplify`, `factor`, `collect`, `normal` and `cancel` using exact, bounded transformations.
- Support more useful linear `solve` systems and `isolate` for derivative expressions.
- Handle nested and structurally equivalent substitutions without silent variable capture.
- Preserve or explicitly report nonzero-denominator and other domain conditions.

## 2. Worksheet execution and workflow
- Stable references to results from prior cells; invalidation when dependencies change.
- Execute All runs strictly sequentially and stops on the first syntax, undefined-symbol, index, or mathematical error.
- Preserve the last successful state and results. Never auto-retry or reenter execution; support cancellation and bounded work.
- Keep failing cell selected and focused with insertion caret at end, plus an inline actionable diagnostic.
- Preserve successful ⌘Enter evaluate-and-advance behavior.
- Test tab operations, Cmd-Delete, Save, recovery, and editor focus from v0.38b.

## 3. Differential geometry
- Correct index-slot and free/dummy-index validation, contraction and symmetry rules.
- Simplify covariant derivatives and tensor expressions without changing sign conventions.
- Golden tests for Minkowski, Schwarzschild and representative constant-curvature metrics.
- No unrequested general PDE solver, unsupported arbitrary symbolic assumptions or changes to metric convention.

## Release gates
1. Add independently reproducible golden and negative tests for each operator, and run prior GR regressions.
2. Ensure deterministic evaluation, safe cancellation, resource limits, and no worksheet data loss.
3. Build a single native Apple Silicon v0.39 DMG in isolated CI; verify architecture, checksum, bundle version and installation on macOS.
4. Keep PR in draft and branch isolated until real macOS acceptance and explicit approval.

**Current status:** approved scope and branch created; implementation and v0.39 DMG pending. v0.38b must still pass native compilation and user acceptance.
