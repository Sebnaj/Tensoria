# Tensoria

**Symbolic tensor calculus and differential geometry for general relativity**

[English](README.md) | [Español](README.es.md)

Tensoria is a scientific worksheet environment for symbolic tensor calculus, differential geometry, and general relativity (GR). It includes a native macOS application and a browser-based application intended for Windows, Linux, and macOS.

> **Development status:** Private research project under active development. Reference baselines: **macOS v0.36** and **Web v0.2**. These are working baselines, **not certified stable v1.0 releases**. The two user interfaces are not yet identical.

## Features

| Area | Supported capabilities |
| --- | --- |
| Symbolic algebra | Simplification, expansion, factorization, substitution, equations, selected assumptions, and subexpression manipulation |
| Tensor calculus | Component tensors, raising/lowering indices, contraction, Levi-Civita covariant differentiation |
| Curvature | Christoffel symbols; Riemann, Ricci, Einstein, Weyl, and curvature invariants |
| Geometry validation | Metric compatibility, Ricci symmetry, selected Bianchi identity checks |
| GR dynamics | Geodesic equations, Lie derivatives, Killing checks, parallel transport, geodesic deviation terms |
| Workspaces | Multiple worksheets, Algebra Trail, saved sessions, custom named metrics and searchable Help |
| Presentation | Green, cream or white themes; English, Spanish, French and Hindi language selection (French/Hindi incomplete) |

Some operations have restricted scope. In particular, geodesic equations are constructed but not generally integrated; the symbolic engine is not a complete replacement for Maple.

## Platforms

- **Native macOS v0.36:** SwiftUI/AppKit Xcode project in [macos/](macos/).
- **Web v0.2:** Browser UI and JavaScript/WebAssembly calculation Worker in [web/](web/), launched with a local Node.js server.

Both applications carry equivalent **mathematical engine modules**, but currently keep separate copies rather than a unified shared build. See [engine convergence](docs/ENGINE-CONVERGENCE.md) and [web parity](web/README-WEB-PARITY.md).

## Installation

### macOS

1. Install a compatible version of Xcode.
2. Open `macos/Tensoria.xcodeproj`.
3. Build and run the application.

The repository distributes source code; it does not yet supply a signed or notarized macOS installer.

### Windows, Linux and macOS — Web

1. Install [Node.js](https://nodejs.org/).
2. Open a terminal in the `web/` directory.
3. Run:

```bash
cd web
node server.cjs
```

4. Open http://127.0.0.1:8765/ and keep the local server running.

Windows users can also run `web/Start-Tensoria-Windows.cmd`; Linux users can run `web/Start-Tensoria-Linux.sh`. Tensoria Web is currently **local**, not a public hosted service.

**Web typography:** the source handoff excluded bundled font binaries. For full KaTeX rendering, restore the font assets from the previously supplied Tensoria Web v0.2 archive into `web/dist/vendor/katex/fonts/`. Do not commit third-party font binaries without confirming redistribution rights.

## Examples

Run each statement in a separate worksheet cell, in the displayed order.

**Minkowski geodesics in 1+1 dimensions**

```text
metric([t,x],[-1,1]);
geodesics();
```

Expected: `acc_t = 0`, `acc_x = 0`.

**Schwarzschild curvature**

```text
loadmetric(schwarzschild);
riccisquared();
weylsquared();
simplify(weylsquared()-48*M^2/r^6);
```

Ricci squared vanishes. Weyl squared is mathematically equivalent to `48*M^2/r^6`; the final check should return `0`, even when the displayed Weyl expression is not canonical.

**Lie derivative**

```text
metric([t,x],[-1,1]);
liederivative([1,0],t^2+x);
```

Expected: `2*t`.

**Save a custom metric**

```text
metric([t,x],[-1,1]);
savemetric(flat2);
```

Then, in a new worksheet, run `loadmetric(flat2);`. Metric names are case-insensitively unique: repeating `savemetric(FLAT2)` must fail without overwriting anything. Re-running the original save cell will also fail after a successful save.

## Tests

Existing JavaScript regression commands:

```bash
cd web
node test-all.cjs
```

```bash
cd macos
node gr-dynamics-036-test.cjs
```

GitHub Actions test configuration is included. These automated tests do **not** certify a native macOS build, browser GUI behavior across Windows/Linux, manual cancellation, or all research geometries.

## Known limitations

- Large symbolic Kerr expressions can exceed complexity limits.
- Rational/trigonometric simplification may leave equivalent expressions in noncompact form.
- French and Hindi user-interface translations remain partial.
- Native macOS and web interfaces differ; full real-device `.tw` cross-platform validation is pending.
- Web Stop terminates the Worker and restores saved session state, rather than interrupting SymEngine internally.
- General ODE solving, complete tetrad/ADM support, and a separate abstract-index tensor mode are not claimed as implemented.

For details, read [macOS release notes](macos/RELEASE-v0.36.md) and [web compatibility notes](web/README-WEB-PARITY.md).

## Repository and collaboration

```text
macos/    Native macOS application
web/      Browser application
docs/     Architecture and convergence notes
.github/  CI workflows
```

The `engine/` shared-build layout remains a **future goal**; the current engine is duplicated across platform folders.

Agreed workflow: treat `main` as the approved reference, work in separate branches (and isolated experimental paths where appropriate), run mathematical and regression tests, verify the changed platform, open a Pull Request, and **merge only after explicit approval**. Branch protection rules need separate configuration in GitHub; this README describes the process, not an enforced setting.

## Documentation

- [macOS v0.36](macos/README-v0.36.md)
- [Web features and limitations](web/README-WEB-PARITY.md)
- [Tensor syntax](web/TENSORS.md)
- [Curvature conventions](web/CURVATURE.md)
- [Engine convergence](docs/ENGINE-CONVERGENCE.md)
- [Third-party notices](web/THIRD-PARTY-NOTICES.md)

## Contributors and credits

Tensoria is a collaborative research-software project in development. Contributor names and institutional affiliations will be listed once confirmed and approved. SymEngine and other third-party mathematical dependencies retain their own attribution and licensing obligations.

## License

The repository currently contains a root [AGPL-3.0 license](LICENSE) and pre-existing notices for external components. A dependency and binary redistribution audit is required before any public release. This document does not alter existing license terms.

---

**Research software under development:** independently verify consequential symbolic results. When reporting a bug, include the metric, coordinates, mathematical conventions, input commands and actual output.
