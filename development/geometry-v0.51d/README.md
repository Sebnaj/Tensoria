# Tensoria 0.51d — experimental alternate Ricci algorithm

**Status: prototype, unvalidated on full symbolic Kerr.** This is not a production release or a replacement for v0.51c.

This isolated branch introduces a GRTensor-inspired alternative Ricci algorithm using the connection trace
`T_mu = Gamma^alpha_{mu alpha} = (1/2) g^{alpha beta} partial_mu g_{alpha beta}`.

The experimental engine evaluates
`R_mu nu = partial_alpha Gamma^alpha_mu nu - partial_nu T_mu + Gamma^alpha_mu nu T_alpha - Gamma^alpha_nu beta Gamma^beta_mu alpha`.
These are general geometric identities; there are no metric-name lookups.

The file `development/geometry-v0.51d/geometry-051d-experimental.js` deliberately does **not** modify the Web or macOS distributions or replace the default `RicciScalar()` implementation.

For testing, load it *after* `geometry-051c.js`, but *before* `session.js`. Two opt-in commands are provided:

- `ricci_trace051d(1,1)`
- `scalar_trace051d()`

Use `node development/geometry-v0.51d/test-trace-051d.cjs` from the repository root for comparisons against the 0.51c direct backend, plus exact analytical results.

**Do not assume this prototype will solve the Kerr memory crash.** The current engine still expands string expressions through `norm()`, and neither block-aware inversion nor a persistent symbolic DAG is implemented. Those are separate workstreams. The trace identity can even be slower on some metrics. All correctness and performance claims must come from measured tests.

Next gates: (1) run existing regressions; (2) direct-vs-trace equivalent Ricci component tests; (3) bounded Kerr components and full scalar, each in a fresh process; (4) measure backend calls, intermediate sizes, WASM memory; (5) only then consider promoting it as the default.
