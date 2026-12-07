> **Tensoria 0.51b development branch:** start with [the 0.51b development guide](README-051B-DEV.md). The stable documentation below remains for Tensoria 0.50.

# Tensoria 0.50

**Symbolic tensor calculus, differential geometry, and general relativity.** Tensoria is available as a native macOS app and as a local browser application for macOS, Windows, and Linux.

> **New here?** Start without reading the full manual. Choose your platform, then try `loadmetric(sphere2); scalar();` → **2**.

| Version | Who it's for | Quick start | Detailed manual |
| --- | --- | --- | --- |
| **Tensoria macOS 0.50** | Apple Silicon Mac users who want a native application | [macOS DMG instructions](macos/README.md) | [macOS manual](macos/MANUAL-0.50.md) |
| **Tensoria Web 0.50** | macOS/Windows/Linux, with a local Node.js server | [Browser setup](web/README.md) | [Web manual](web/MANUAL.md) |

## Your first calculation

Open a worksheet and run:

```text
loadmetric(sphere2);
scalar();
```

**Expected output:** `2`, the scalar curvature of a unit 2-sphere.

## What it supports

Symbolic algebra; tensor components and indices; Christoffel symbols; Riemann, Ricci, Einstein and Weyl tensors; invariant calculations; built-in metrics including Kerr, FLRW, Vaidya, LTB and Szekeres; field-equation tools; several worksheets; Markdown; result history; local `.tw` document interchange; and cancellation of expensive computations.

## Install

**Native Mac:** use the 0.50 Apple Silicon (arm64) DMG. It is test-signed but not notarized; macOS may require **right-click → Open**. Action artifacts can expire. See the [macOS guide](macos/README.md) and [release branch](https://github.com/Sebnaj/Tensoria/tree/release/v0.50-dmg).

**Web:** install [Node.js LTS](https://nodejs.org/), run `cd web && node server.cjs`, and visit **http://127.0.0.1:8765/**. All math runs locally in the browser.

## Keep learning

- [Quick start: Mac](macos/README.md) · [Quick start: Web](web/README.md)
- [macOS manual](macos/MANUAL-0.50.md) · [Web manual](web/MANUAL.md)
- [Math syntax](web/TENSORS.md) · [Curvature conventions](web/CURVATURE.md) · [Workflow and saving](web/WORKFLOW.md)
- [macOS vs Web compatibility](web/README-WEB-PARITY.md)

**Scope:** Version 0.50 is a working research tool, not a complete Maple/xAct replacement. Both share the computational modules, but their UI is not identical. Real-world macOS↔Web `.tw` interoperability should be checked on backed-up documents before relying on it; large Kerr calculations may exceed symbolic limits. The native Mac build has a known isolated `$x$` Markdown rendering issue, which the browser version does not.

[Leer en español](README.es.md) · [English](README.en.md)
