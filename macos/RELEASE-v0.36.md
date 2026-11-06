# Tensoria v0.36 — GR differential geometry

**Status:** Source release for Xcode acceptance testing. Not compiled with macOS AppKit/SwiftUI in this environment.

Based on v0.35, preserving `Execute All` stopping on the first error, separate worksheets, and safeguards on named metric storage.

## Added operators

All vector arguments below are coordinate **contravariant** component lists in the coordinate ordering of the active metric. Mathematical command names remain in English.

| Command | Meaning and limitations |
|---|---|
| `geodesics()` | Returns one equation per coordinate in terms of `v_coord = dx^coord/dλ` and `acc_coord = d²x^coord/dλ²`, for an affine parameter. Does not integrate the ODEs. |
| `liederivative([X1,...],expression)` | Lie derivative along X for scalar expressions and tensors with 1–3 free indices, computed componentwise (up to 256 components). |
| `killingequations([X1,...])` | Matrix of \((\mathcal L_X g)_{ab}\); no automatic solution of the PDE system. |
| `checkkilling([X1,...])` | Checks \(\mathcal L_Xg=0\) by simplifying each independent component. A nonzero simplification residual is reported as **not verified**, not a mathematical theorem that no equivalent representation could vanish. |
| `paralleltransport([U1,...],[V1,...])` | Computes \(\nabla_U V\) as a component vector. It does **not** solve parallel transport along a curve. |
| `geodesicdeviation([U1,...],[ξ1,...])` | Computes \(R^a{}_{bcd}U^b ξ^c U^d\) according to the existing Riemann convention, without integrating a Jacobi equation. |
| `covariantlaplacian(T{^a})` | The connection (rough) Laplacian \(g^{bc}\nabla_b\nabla_c T\), for rank-1/2 tensors (or a scalar). It is **not** the Hodge, Lichnerowicz or other curvature-adjusted Laplacian. |

## Copy/paste tests (separate worksheet cells)

```
metric([t,x],[-1,1]);
geodesics();
killingequations([1,0]);
checkkilling([1,0]);
liederivative([1,0],t^2+x);
liederivative([1,0],g{_a _b});
paralleltransport([1,0],[t,x]);
geodesicdeviation([1,0],[0,1]);
V{^a}:=[t^2,x^2];
covariantlaplacian(V{^a});
```

Expected: `geodesics()` gives `acc_t=0`, `acc_x=0`; `killingequations([1,0])` is zero; `checkkilling([1,0])` verifies; Lie scalar is `2*t`; \(\nabla_U V=[1,0]\); geodesic deviation is zero in Minkowski; vector rough Laplacian is `[-2,2]`.

Schwarzschild check:

```
loadmetric(schwarzschild);
checkkilling([1,0,0,0]);
checkkilling([0,0,0,1]);
```

Both checks should verify stationary and axial symmetry in standard coordinates.

## Validation

- All **30** `*.cjs` source/engine test scripts passed in the Linux runtime, including the new `gr-dynamics-036-test.cjs` and checks for Schwarzschild Killing vectors.
- New JavaScript passed `node --check`; the Swift source passed `swiftc -frontend -parse`, which **does not** constitute an Xcode/macOS build.
- ZIP integrity was checked after packaging.

## Known limitations

- Symbolic computations are limited by complexity guards; Kerr curvature may still exceed those limits.
- `normal()`/`cancel()` still need improved canonical simplification of some Schwarzschild Weyl² expressions. A zero equivalence residual was tested in v0.35, but fully compact output is not guaranteed.
- Automatic solving of Killing PDEs, numerical ODE integration, finite-parameter parallel transport, and high-rank general tensor Lie derivatives are outside this version.
- Full user-visible French/Hindi localization still needs a separate audit, though new Help entries have initial translations.
- `Stop Calculation` button visibility was confirmed by the user, but explicit manual cancellation remains unverified in the user's Mac acceptance tests.
