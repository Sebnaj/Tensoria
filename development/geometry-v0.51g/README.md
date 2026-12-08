# Tensoria v0.51g — sparse Ricci planner (experimental)

**Branch:** `development/geometry-v0.51g`  
**Status:** Source implementation committed and offline structural tests checked. **Not yet verified with the genuine SymEngine WASM in this branch.** Not integrated into the macOS or Web application.  
**GitHub Actions:** **Not used.** There are no 0.51g workflow files or automation builds.

## Scope

0.51g builds on experimental 0.51d (alternative Ricci), 0.51e (blockwise metric inversion), and 0.51f (factor-preserving geometric expression graph) without changing any 0.51c defaults.

The general identity used is:

```
R_ab = d_c Gamma^c_ab - d_b T_a
     + Gamma^c_ab T_c - Gamma^c_bd Gamma^d_ac

T_a = Gamma^c_ac = 1/2 g^{bc} d_a g_bc
    = 1/2 d_a(log |det(g)|)
```

For a metric with independent blocks B, the connection trace is calculated as

```
T_a = (1/2) sum_B (d_a det(B))/det(B)
```

so a product determinant never needs to be expanded and differentiated as a single expression. These identities require nondegenerate metric blocks and preserve excluded-denominator conditions carried by the metric.

### Included algorithms

1. **Direct factored Ricci:** reuses `ricciFactored051f`, computed from Christoffels using the established v0.51c curvature convention.
2. **Connection-trace factored Ricci:** uses v0.51f connection coefficients and derivatives, but replaces the contracted Christoffel derivative with the trace identity.
3. **Connection-trace methods:** metric contraction, full determinant differentiation, or independent 1x1/2x2 block determinants.
4. **Sparse Ricci scalar contraction:** contracts only independent nonzero inverse-metric entries; no dense Ricci tensor is materialized.
5. **Structural heuristic planner:** diagonal metrics use the direct route, non-diagonal metrics use trace Ricci, and structurally disconnected small blocks use block determinants. Choices are made using matrix structure, never metric names.
6. **Per-metric caching and explicit budgets:** only successful results are cached. A 0.51g stage longer than 18,000 characters stops with an actionable error. This does *not* guarantee that a single WASM backend call cannot run out of memory.

### Experimental commands

| Command | Calculation |
| --- | --- |
| `ricci_planned051g(i,j)` | Selected Ricci backend, 1-based slots |
| `ricci_direct051g(i,j)` | Force 0.51f direct factored method |
| `ricci_trace051g(i,j)` | Force connection-trace factored method |
| `scalar_planned051g()` | Sparse scalar contraction with selected method |
| `scalar_direct051g()` | Force direct Ricci route |
| `scalar_trace051g()` | Force connection-trace Ricci route |
| `connectiontrace051g(i)` | Connection trace T_i, 1-based |
| `geometry_plan051g()` | Explain method choice and show counters |

The existing `ricci(i,j)`, `RicciScalar()`, and `kretschmann()` remain untouched. 0.51g experimental commands are loaded **only by the local Node test harness**, not by installed macOS/Web Tensoria.

## Local checks (no GitHub Actions)

From repository root, with Node 22+:

```bash
git switch development/geometry-v0.51g
node --check development/geometry-v0.51g/geometry-051g-experimental.js
node development/geometry-v0.51g/test-planner-offline-051g.cjs
node development/geometry-v0.51d/test-trace-051d.cjs
node development/geometry-v0.51e/test-structural-051e.cjs
node development/geometry-v0.51f/test-expression-graph-051f.cjs
node development/geometry-v0.51f/test-factored-051f.cjs
node development/geometry-v0.51g/test-planner-051g.cjs
```

The new exact mathematical suite compares three Ricci paths against the v0.51c baseline, for Cartesian and spherical Minkowski, a unit sphere, Schwarzschild, flat FLRW, and two non-diagonal 2D metrics. More expensive Vaidya and Reissner–Nordström cases are opt-in:

```bash
node development/geometry-v0.51g/test-planner-051g.cjs --extended
```

The nontrivial 4D block-metric regression compares full-determinant, block-determinant, and metric-trace formulas. For

```
g = [[1,0,0,t],[0,2,0,0],[0,0,3,0],[t,0,0,4]]
```

the expected connection trace is `T_t=-t/(4-t^2)`. This identity was independently checked using SymPy; it does **not** establish that the current Tensoria code produces it.

## Performance and memory: independent-process benchmarks

```bash
node development/geometry-v0.51g/benchmark-051g.cjs --once
node development/geometry-v0.51g/benchmark-051g.cjs --once --extended
node development/geometry-v0.51g/benchmark-051g.cjs --once --kerr
node development/geometry-v0.51g/benchmark-051g.cjs --once --kerr-scalar
```

The last command deliberately attempts the unresolved **full symbolic Kerr Ricci scalar**. Each method runs in a fresh Node child process with a timeout and bounded JS heap. The report `tensoria-051g-local-benchmarks.json` includes result length, cold/warm times, backend calls, process heap and reported WASM linear-memory allocation. A timeout, fatal WASM exception or missing result is reported as a **failure**.

**Do not interpret benchmark completion as mathematical certification:** run the exact regressions independently.

## Outstanding before v0.51h or macOS integration

- Run the real WASM tests and fix any actual discrepancies.
- Compare cold performance and memory for all routes; the heuristic is not claimed optimal.
- Verify Kerr independent Ricci components and the full Ricci scalar. In particular **Kerr R=0 without a memory error has NOT been demonstrated** in this branch.
- Add stronger process/worker isolation for unrecoverable WASM traps, plus component-level profiling.
- Verify cross-platform and notebook persistence before the final integrated DMG.
- Do **not** hardcode known curvature answers into the engine.
