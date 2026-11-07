# Tensoria v0.40 — unified equation solving and ODEs

This is **one release**. The previously proposed v0.40 (solve/isolate) and v0.41 (dsolve) are combined into **v0.40**. The version number v0.41 is not a separate deliverable for this scope.

## Scope
1. Extend existing `solve` for broader linear systems, compatible nonlinear equations, multiple roots, and explicit inconsistent/underdetermined cases. Do not duplicate existing functionality.
2. Extend existing `isolate` for symbolic functions and derivatives, with explicit coefficient-nonzero conditions and diagnostics for unsupported nonlinear structures.
3. Add `dsolve` for verified classes: separable first-order ODEs, first-order linear ODEs, and selected second-order constant-coefficient linear ODEs.
4. Initial conditions only where supported; show integration constants otherwise.
5. Validate solutions by substitution into original equations, preserving assumptions and singular branches. Reject unsupported equations rather than invent a closed form.
6. Bound computation time/complexity and avoid regressions to existing tensor/GR operations.

## Mandatory worksheet semantics
- Run All must perform a full symbolic restart, then evaluate every calculation cell in order from a clean state.
- Stop on first error, never execute later cells, and never auto-retry.
- Old displayed results may remain as stale visual references but must never enter new symbolic computations.
- Retain the persistent metric *catalog* while clearing active metric and all mathematical session state.

## Acceptance criteria
- Golden tests for linear/nonlinear systems, degeneracies, derivative isolation, each supported ODE family and initial conditions.
- Negative tests for singular coefficients, division by zero, unsupported ODEs, non-equivalent substitutions, and cancellation.
- Regression tests for Minkowski, Schwarzschild, Bianchi, geodesics, Killing and existing worksheets.
- Native Apple Silicon compilation and a verified experimental DMG.
- Isolate all work on `development/macos-v0.40`; do not merge to `main` without explicit approval.

## Current implementation status (experimental)
- Added a square linear solver for 1–6 unknowns with symbolic residual checks. Singular and non-unique branches currently return a diagnostic; they are **not** solved parametrically.
- Added `dsolve(equation,y(t))` for autonomous first-order affine equations with constant coefficients, plus equations y'=p(t) for verified polynomial p of degree up to three, optional single initial condition `y(t0)=value`, and the second-order constant-acceleration family `y''(t)=a` with optional two initial conditions at t=0.
- Added a verified-branch implementation for the separable nonlinear family `y'=k*y^2`, including the equilibrium solution `y=0` and the nonzero solution with its denominator condition. Runtime confirmation remains pending.
- Added a runtime test harness and Apple Silicon DMG CI workflow.
- **Not yet implemented:** other separable nonlinear ODE families, first-order linear equations with nonconstant coefficient of y, general second-order constant-coefficient homogeneous and forced ODEs, full nonlinear system solving, and parametrized singular systems.
- **Not yet verified:** successful WASM execution, Xcode build, DMG checksum and runtime regression results. No claim of release readiness.
- Do not merge into main without explicit approval.

## Verified CI build
- GitHub Actions run [42339812341](https://github.com/Sebnaj/Tensoria/actions/runs/42339812341) completed successfully on macos-15 (arm64).
- JavaScript syntax, existing algebra regression, v0.40 runtime cases, Swift parser, Xcode preflight, app/DMG packaging, SHA-256 check, hdiutil verification, arm64 Node runtime and codesign verification passed.
- Artifact: `Tensoria-v0.40-arm64-experimental-DMG` (unsigned, experimental). CI is manual-only to avoid repeated emails.
- This validates the bounded supported cases; general nonlinear solve, arbitrary separable equations, and general variable-coefficient ODEs remain unsupported. Manual GUI acceptance is not yet confirmed.
