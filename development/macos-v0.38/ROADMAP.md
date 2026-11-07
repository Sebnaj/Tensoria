# Tensoria macOS v0.38 — Mathematical power (Option A)

**Approved direction:** mathematical engine improvements, not a Maple-style UI redesign.

**Base:** `development/macos-v0.37` (experimental; PR #3 is still a draft). All changes for v0.38 belong under `development/macos-v0.38/`, with testable, recoverable commits. Never edit `main`, approved v0.36, or the v0.37 development files in place.

## Six checkpoints and acceptance criteria

### 01 — Symbolic simplification
- Evaluate exact multivariate rational cancellations and common-factor extraction.
- Extend `simplify()`, `normal()`, and `cancel()` **only** where sound and bounded.
- Verify identities via exact residuals. Preserve domain exclusions and nonzero-denominator conditions.
- Compare successful v0.36/v0.37 results before and after.

### 02 — Curvature invariants
- Improve compact canonical output of `weylsquared()` and `riccisquared()`.
- Add golden identities for Minkowski, constant-curvature examples and Schwarzschild.
- Never change Riemann-sign or metric conventions without explicit approval.

### 03 — Advanced tensor algebra
- Strengthen index-slot validation, contractions and nested covariant derivatives.
- Cover symmetry/antisymmetry and tensor rank boundaries, including invalid input.
- Do not silently reinterpret bound/free indices.

### 04 — GR research operators
- Validate and extend (in small, mathematically defined increments) geometric projectors, congruence kinematics and exact-solution diagnostics.
- Each new operator needs written conventions, supported dimensions, and expected values for analytic test metrics.
- Explicitly exclude a general PDE solver or ODE integrator from automatic scope.

### 05 — Performance and safety
- Measure time and expression-size growth on representative geometries.
- Cache only unambiguous immutable intermediate results and invalidate them on metric/assumption change.
- Enforce resource limits and retain worksheet state on errors or interruption.

### 06 — Mathematical release candidate and ARM64 DMG
- Run previous stable mathematical regressions plus new cross-version golden tests.
- Build and validate an isolated `arm64` DMG using macOS CI.
- macOS manual validation, .tw round-trip, save/restore, and sign/notarize checks are still release gates.
- **Intel packaging is deferred**; keep existing cross-architecture source compatibility, do not remove Intel support.

## Rules

- Each checkpoint gets its own committed code, tests and explicit status; never mark it done on documentation alone.
- Initial checkpoints use an **isolated preview build** copied from the v0.37 development baseline; avoid modifying frozen source.
- Once a checkpoint passes CI, retain its commit SHA for rollback.
- PRs stay draft. Nothing is merged to `main` without the user's manual checks and explicit authorization.
- A generated DMG is an experimental installer until installed and checked on a real Mac.
