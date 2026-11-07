# Tensoria v0.41 — bounded PDE/field-system release candidate

The v0.41 experimental branch combines the requested PDE substitutions, field equation systems and LaTeX/PDF worksheet export. No changes are merged to main.

## Supported and implemented

**PDE and differential substitutions**
- `pdesubstitute`: simultaneous function-jet substitutions with conflicting/cyclic-rule detection (64 rules maximum).
- `pdeprolong` and `pdeprolongrules`: chain-rule-aware prolongation through mixed partial derivatives; max order 4 and max 64 output rules.
- `pdecompatibility`, `pdecheck`: necessary commuting-mixed-partial conditions, exact-zero verification and explicit simple contradictions.
- Unresolved symbolic compatibility conditions remain equations; a nonzero symbolic residual is never silently declared incompatible.

**Field equations**
- `fieldcomponents`: rank-two tensor components as a nested 2D matrix rendered via native LaTeX pmatrix, 2–4 dimensions, including Einstein, Ricci, metric `g` and named user tensors.
- `fieldequations`: complete component equations, vacuum `0`, scalar couplings, tensor sums `Einstein+F` and terms `Lambda*g`.
- `fieldresiduals`, `independenteqs`, `fieldreduce`: normalized residuals, exact duplicate/zero removal, and verified derivative substitutions.
- `fieldbasis`: conditional Gaussian elimination for up to 64 affine equations in 1–8 chosen symbols/function jets; detects numeric inconsistencies and reports nonzero-pivot conditions.

**Export**
- Native macOS **Export LaTeX**: entire worksheet including text, source, typed mathematics, domain conditions, saved-result/stale status, and error diagnostics, with TeX escaping.
- Native macOS **Export PDF**: math-formatted PDF when MacTeX/`pdflatex` is installed; explicit AppKit text-only fallback otherwise. PDF creation is atomic and prevents partial overwrite on TeX failure.
- `export-tex.cjs`: offline CLI TeX export and optional PDF, including input bounding, sanitized math, and atomic PDF output.

## Executable acceptance tests

- v0.40 regressions for symbolic solve/dsolve.
- PDE prolongation, mixed partials, direct/indirect cycles, conflicting rules, compatibility positive/negative.
- Rank-two Einstein tensor in Minkowski, Schwarzschild vacuum Einstein equations, unit two-sphere `Ricci=g`, cosmological `Einstein+Lambda*g`.
- Field-basis rank reduction, numerical inconsistency and nonlinear rejection.
- Math-preserving TeX export/escaping and native Swift parsing plus full ARM64 Xcode compilation, checksum, image and signature verification.

## Explicit mathematical boundaries

This is not a general nonlinear PDE solver, differential Gröbner-basis system, Cartan–Kuranishi completion engine, automated Killing/Noether reduction, or a proof of global integrability. Dropping a duplicate residual is not a declaration that other field equations are functionally independent. `fieldbasis` assumes its nonzero-pivot conditions; singular branches need separate analysis.

The LTB and Szekeres mixed-partial tests validate relevant algebraic primitives, **not** all 4D model field equations. Full LTB, Szekeres I/II and Vaidya metric goldens with arbitrary free functions remain a separate research-grade acceptance task; their solutions must not be guessed. The native math PDF path also depends on a TeX distribution being installed. Manual graphical UI acceptance on the user's Mac is not verified by GitHub Actions.

For user-facing syntax and examples, see [COMMANDS.md](COMMANDS.md).

## Release discipline

Keep this experimental draft PR independent of main. Do not merge without explicit approval. The DMG CI workflow is manual-only to avoid recurring failed-build email notifications.

## Latest validated ARM64 build

- **GitHub Actions run:** [42341794173](https://github.com/Sebnaj/Tensoria/actions/runs/42341794173), successful on macos-15/arm64.
- **Validated source SHA:** `3cb180b3795231a27ca85daef84bfb3578cac21a`. Subsequent workflow-only changes disable automatic build emails and do not change application source.
- **Artifact:** `Tensoria-v0.41-arm64-experimental-DMG` (unsigned, GitHub Actions artifact, integrity verified).
- **Passing:** JavaScript syntax, baseline algebra, v0.40 regression, v0.41 PDE/field runtime and GR goldens, native Swift parsing, TeX exporter tests, macOS Xcode build, DMG checksums and `hdiutil`, arm64 bundled Node runtime, code-signature verification.

This certifies the implemented, documented bounded command behavior. It does not certify arbitrary 4D research-model EFE systems or substitute for manual GUI acceptance on the user's Mac.

## Matrix rendering and algebraic redundancy fix (review notebook)

- `fieldcomponents` now returns a true nested matrix, and the native result LaTeX is a `pmatrix`, not a flat 4x4 component list. This fixes the representation requested in cells 24/25/27/33/34/38/44/47/49.
- `independenteqs` and `fieldequations` may omit a polynomial constraint provably implied by an earlier one-symbol equation such as `Lambda=0`. This removes the redundant sphere2 `Lambda*sin(theta)^2=0` relation in cell 30. Non-polynomial or target-denominator cases are conservatively retained.
- Golden tests check Minkowski 4x4 metric and vanishing Einstein, sphere2 2x2 metric, FLRW 4x4 shape, rendered `pmatrix` TeX, equation consequence detection and the sphere2 cosmological example.
- **Verified macOS ARM64 run:** https://github.com/Sebnaj/Tensoria/actions/runs/42344132618 (all jobs successful; SHA256/hdiutil/codesign verification and artifact published). Preview binary based on commit `80397479c8301daa70f2df8fcba46adc082a029b`.
- Closing-tab lifecycle crash remains a separate UI acceptance issue; this build contains the previous patch, but no automated click-to-close GUI test has established that it is fixed on the user's Mac.
