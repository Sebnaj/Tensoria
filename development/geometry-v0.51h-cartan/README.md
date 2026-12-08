# Tensoria 0.51h — Cartan coframe curvature backend

**Branch:** `development/geometry-v0.51h-cartan`  
**Status:** experimental source + regression suites; **not integrated into a distributed app or DMG**.  
**Build policy:** no GitHub Actions (none triggered or configured for this branch).

## Why a frame formalism

v0.51c–g optimized coordinate-basis algebra and introduced direct and
connection-trace Ricci methods. Many diagonal geometries already compute
quickly, while Kerr's full coordinate Ricci scalar remains unverified due to
symbolic intermediate growth. This branch adds a genuinely different backend
that does **not compute coordinate Christoffels**.

The general Cartan approach also underlies an eventual Newman–Penrose
implementation, but this commit does **not** pretend to supply all twelve NP
spin coefficients, complex conjugation, five Weyl scalars, Bianchi identities,
or a type-D shortcut.

## Mathematical definitions

Let the coframe have components `E[a][mu]`:

```
theta^a = E^a_mu dx^mu
e_a = F^mu_a partial_mu
F = inverse(E)
g_mu nu = eta_ab E^a_mu E^b_nu
[e_b,e_c] = C^a_bc e_a
```

where `eta_ab` is constant and nondegenerate. It can be diagonal orthonormal
(e.g. [-1,1,1,1]), Riemannian ([1,1]), or a constant null Gram matrix.

Tensoria uses `Gamma^a_bc` where **the last index c is the differentiation
direction**: `nabla_(e_c) e_b = Gamma^a_bc e_a`.

The coefficients follow from the torsion-free Koszul formula:

```
2 Gamma_(a b c) = C_(c a b) + C_(b a c) - C_(a b c)
```

The curvature uses the second Cartan equation, including the essential
nonholonomic correction:

```
R^a_bcd = e_c(Gamma^a_bd) - e_d(Gamma^a_bc)
  + Gamma^a_ec Gamma^e_bd - Gamma^a_ed Gamma^e_bc
  - C^e_cd Gamma^a_be
Ricci_bd = R^a_bad
R = eta^bd Ricci_bd
```

All formulas are metric-name agnostic.

## Implemented

- Generic square coframe, dimensions 2–4, and arbitrary constant real Gram
  metric, including a standard four-dimensional real null Gram matrix.
- Sparse **bipartite-block** inversion of the coframe (frame-row and coordinate
  column blocks can have different index labels).
- Optionally supplied dual frame; **must be verified exactly** before
  curvature is calculated. This can be useful for Kerr if a symbolic
  inversion is expensive.
- Coframe-derived coordinate metric `E^T eta E`, independent of whether
  a coordinate metric has previously been loaded.
- Anholonomy `C^a_bc`, Levi-Civita connection, Cartan Riemann, Ricci
  tensor, Ricci scalar, torsion-free identity check.
- Sparse summation, zero pruning, bounded simplification, cached derivatives,
  per-frame caches and intermediate-size guards.
- Frame redefinition clears caches; metric redefinition invalidates any
  existing frame. The original coordinate-based Tensoria commands are
  untouched.
- Nondegenerate block determinant conditions are retained in displayed
  results. Assumptions about square-root branches still need separate
  consideration on the real domain.

## Experimental worksheet commands

The commands below work only in the **local Node test harness that loads the
Cartan overlay**; they do not yet work in the distributed macOS application.

```text
dim := 2;
coord := (r,phi);
cartan_define051h([[1,0],[0,r]],[1,1]);
cartan_verify051h();
cartan_structure051h(2,1,2);
cartan_connection051h(1,2,2);
cartan_torsioncheck051h(2,1,2);
cartan_riemann051h(1,2,1,2);
cartan_ricci051h(1,1);
cartan_scalar051h();
cartan_metric051h(2,2);
cartan_stats051h();
```

If providing the dual `F[coordinate][frame]` explicitly:

```text
cartan_define051h(coframe, gram, dual);
cartan_verify051h();
```

A dual that cannot be proved to satisfy `F E=I` is rejected for curvature
work; floating point agreement alone is not enough.

### Newman–Penrose-style null Gram matrix

For the frame order `(l,n,m,mbar)`, a common signature `(-,+,+,+)`
convention gives:

```text
[[0,-1,0,0],
 [-1,0,0,0],
 [0,0,0,1],
 [0,0,1,0]]
```

This is **frame-level support for a constant null Gram form**, not yet a full
complex NP package. No `mbar=conjugate(m)` identities are inferred.

## Local tests — no GitHub Actions

From repository root with Node 22+:

```bash
git switch development/geometry-v0.51h-cartan
node --check development/geometry-v0.51h-cartan/cartan-051h-experimental.js
node development/geometry-v0.51h-cartan/test-cartan-offline-051h.cjs
node development/geometry-v0.51h-cartan/test-cartan-051h.cjs
node development/geometry-v0.51h-cartan/benchmark-cartan-051h.cjs --once
```

The offline test uses a deliberately small mocked symbolic engine and was
**actually executed successfully** in an isolated JavaScript runtime. It
checks structural blocks, signs, no-torsion, frame replacement and null
Gram structure but cannot certify SymEngine integration or exact Ricci
curvature.

The mathematical suite imports the frozen real SymEngine WASM and has
**not yet been executed** in this branch. It compares analytic answers and
tests polar coordinates, the unit sphere, a curved non-diagonal metric, real
null Gram frames and cache invalidation.

Independent mathematical oracles were **actually executed with SymPy**,
with all cases passing:

```bash
python3 development/geometry-v0.51h-cartan/oracle-cartan-051h.py
```

### Kerr / Carter coframe: bounded stress tests

These stress tests are opt-in, not part of the automatic local default:

```bash
node development/geometry-v0.51h-cartan/test-cartan-051h.cjs --kerr-metric
node development/geometry-v0.51h-cartan/test-cartan-051h.cjs --kerr-ricci
node development/geometry-v0.51h-cartan/benchmark-cartan-051h.cjs --once --kerr
```

For a Kerr coframe in Boyer–Lindquist coordinates:

```
Sigma = r^2+a^2*cos(theta)^2
Delta = r^2-2*M*r+a^2
theta^0 = sqrt(Delta/Sigma) * (dt-a*sin(theta)^2*dphi)
theta^1 = sqrt(Sigma/Delta) * dr
theta^2 = sqrt(Sigma) * dtheta
theta^3 = sin(theta)/sqrt(Sigma) * ((r^2+a^2)*dphi-a*dt)
eta = diag(-1,1,1,1)
```

The metric identity `g=E^T eta E` has been verified **independently with
SymPy** (with the expected real-domain square-root restrictions). However,
**Kerr Ricci-flatness and Kretschmann have not been computed by the 0.51h
Tensoria backend**. These are explicit pending acceptance gates; do not
report a timeout or memory error as a zero.

The parent benchmark starts each metric/method in an independent bounded
Node child process, compares its result to a mathematical oracle, and writes
`tensoria-cartan-051h-benchmark.json` locally. Only results that complete
and have zero exact residual count as successful.

## Known limitations and next work

- This is an expression-string/CAS-backed experimental frame engine; it does
  **not** supply a persistent native SymEngine expression DAG.
- The backend still depends on SymEngine simplifying some intermediate
  rational, trigonometric and square-root expressions; poorly chosen frames
  may be slower than coordinate calculations.
- A coframe with arbitrary `difalias` functions is **explicitly rejected**
  pending a jet-aware source path. Existing coordinate calculations still
  support them.
- Generic **complex conjugation**, Newman–Penrose spin coefficients,
  `Psi_0...Psi_4`, Ricci NP scalars, and principal-null frame detection
  require a separate implementation and rigorous sign-convention tests.
- No basis-independent automatic tetrad construction from an arbitrary
  metric is promised in this branch; users must supply a coframe (and may
  optionally supply and exactly verify its dual).
- A JavaScript character guard does not eliminate native WASM memory traps.
- Before any macOS or Web release: run actual WASM regressions, compare
  cold-process memory/time against v0.51c/g on Kerr, and confirm source,
  notebook and UI compatibility. Then package one **local** macOS release
  candidate for full user testing.

## Reference

This formulation follows the standard two Cartan structure equations.
GRTensorIII's source has separate basis and NP tetrad implementations:
https://github.com/grtensor/grtensor3src
