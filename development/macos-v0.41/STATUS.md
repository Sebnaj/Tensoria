# Tensoria v0.41 — experimental, NOT COMPLETE

Approved target combines the earlier v0.42 (PDE/differential substitutions), v0.44 (field equation systems), and v0.45 (LaTeX/PDF export).

## Implemented so far
- `fieldresiduals([eq,...])`: normalized scalar equation residuals, at most 128 equations.
- `independenteqs([eq,...])`: removes identically zero equations and exact duplicate/opposite residuals. This is **not** a general independence test or differential ideal reduction.
- `pdesubstitute(expr,[diff(f(t),t)=rhs,...])`: simultaneous substitutions of function jets, with simple recursion rejection and a 64-rule bound. No prolongation or differential closure.
- `export-tex.cjs`: separate command-line TeX exporter for worksheet JSON, optional PDF through locally installed pdflatex. **Not yet connected to the native application's export menu**.
- v0.41 isolated macOS build script and CI.

## Still required before v0.41 is complete
- General PDE derivative substitution including mixed partials, differentiation/prolongation of substitution rules and consistency checks.
- Field equations: tensor-component extraction, robust algebraic/differential redundancy checks, reductions, consistency and conservation verification.
- Native UI already has Export LaTeX and Export PDF in the inherited macOS application. PDF uses AppKit text printing (not TeX typesetting); improve mathematical fidelity, escaping, pagination and export error handling. The standalone CLI exporter is additional, not a native menu integration.
- Mathematical golden tests on LTB, Szekeres, Vaidya, Schwarzschild and Minkowski, plus GUI acceptance and successful signed/unsigned experimental ARM64 DMG CI.

Do not merge into main. This branch is experimental. Do not present it as a finished v0.41 release.
