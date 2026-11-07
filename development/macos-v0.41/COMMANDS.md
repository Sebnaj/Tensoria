# Tensoria v0.41 — PDE and field equation reference (experimental)

The commands below run in the symbolic worksheet after `development/macos-v0.41/build.cjs` has assembled the native preview. They are **bounded symbolic helpers**, not a general PDE integrator or a complete differential-ideal algorithm.

## Partial differential equations

- `pdesubstitute(expression,[diff(f(t,x),t)=A,...])` applies a simultaneous set of function/derivative replacements. This does **not** automatically differentiate the rules; substitutions cannot contain direct or indirect cycles.
- `pdeprolong(diff(f(t,x),t)=A,x,1)` differentiates both sides with respect to `x`. Order is an integer 0–4.
- `pdeprolongrules([diff(f(t,x),t)=A],[x])` produces the original rules plus derivatives with respect to supplied coordinates. The total rule count is bounded at 64. Potentially conflicting mixed-partial rules are **not** selected automatically: inspect compatibility first.
- `pdecompatibility(diff(f(t,x),t)=A,diff(f(t,x),x)=B,t,x)` yields the necessary condition `diff(A,x)=diff(B,t)` under smoothness and commutation of partial derivatives.
- `pdecheck(...)` returns a verified message when the compatibility residual simplifies exactly to zero, reports an error for a provably nonzero rational constant residual, and returns an unresolved condition otherwise. An unresolved condition is not evidence of consistency.
- Example: `pdesubstitute(diff(f(t,x),t,x),pdeprolongrules([diff(f(t,x),t)=x],[x]))` produces `1`.

## Field equations

- `fieldcomponents(Einstein)`, `fieldcomponents(Ricci)`, or `fieldcomponents(T)` returns a proper 2D matrix of a rank-two tensor's components (dimensions 2–4), with rows and columns preserved, with indices ranging from coordinate 1 through dimension.
- `fieldequations(Einstein,0)` generates vacuum Einstein component equations and removes exactly zero and exactly duplicated/opposite residuals.
- `fieldequations(Einstein+Lambda*g,T,kappa)` supports a sum of covariant rank-two tensors and scalar multiples, including cosmological or Codazzi corrections. The metric is available as `g` in this command.\n- `fieldequations(Einstein,T,kappa)` generates `G_ab=kappa*T_ab` for a previously defined covariant rank-two `T`. Both sides must use matching index variance; units and sign convention are the user's responsibility.
- `fieldbasis([eq1,...],[x,y,...])` performs condition-aware Gaussian elimination of equations proved affine in up to eight chosen variables or derivative symbols, retaining a basis and detecting numeric contradictions. A symbolic pivot introduces an explicit nonzero branch condition. It does **not** explore singular parameter branches.\n- `fieldresiduals([eq1,eq2,...])` evaluates `lhs-rhs` for a list of equations.
- `independenteqs([eq1,eq2,...])` removes exactly zero residuals and exact duplicate/opposite residuals.
- `fieldreduce([eq1,...],[derivative=expression,...])` performs simultaneous substitution, drops proven zero equations, and removes duplicate/opposite residuals. It does **not** assert functional independence of the remaining equations.
- All field reductions use a bounded maximum of 128 equations and 64 substitution rules.

## Export

The macOS preview's **Export LaTeX** emits an editable document containing every cell, source expression, results, mathematical LaTeX when available, conditions, error diagnostics, and a warning for stale results. It escapes TeX-special characters in user prose.

**Export PDF** uses the same mathematical source with a locally installed `pdflatex` (MacTeX), with shell escape disabled and a bounded compilation. Where no MacTeX installation is found, the original no-dependency AppKit print path is retained as an explicitly **text-only** PDF.

For command-line export of a worksheet JSON snapshot:
`node development/macos-v0.41/export-tex.cjs worksheet.json worksheet.tex [--pdf]`.

## Correctness limits

Exact algebraic equality is checked through the existing SymEngine-based simplifier. If a simplification cannot be proved, the system leaves the condition unevaluated rather than assuming it. It is not a Gröbner basis or Cartan–Kuranishi completion engine, and does not infer missing differential constraints, all index symmetries, global integrability, or solutions of arbitrary GR PDEs. These require dedicated mathematical derivation and validation.
