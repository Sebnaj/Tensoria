# Tensoria macOS v0.37 — Experimental isolated release track

**Goal:** build the first test DMG without modifying macOS v0.36 or main.

The build tool copies the approved v0.36 project to a Git-ignored .preview folder and loads its optional, conservative verification extension only in that copy.

| Checkpoint | Scope |
|---|---|
| [01](checkpoint-01.md) | Experimental verifyzero/verifyequivalent algebra diagnostics |
| [02](checkpoint-02.md) | Curvature and Schwarzschild invariant regression |
| [03](checkpoint-03.md) | Tensor differential geometry regression |
| [04](checkpoint-04.md) | Scientific inspector and history smoke tests |
| [05](checkpoint-05.md) | Failure stop, snapshot, packaging preflight |
| [06](checkpoint-06.md) | Test .app and unsigned DMG with SHA-256 |

From repository root: `node development/macos-v0.37/test-all.cjs`.

On a Mac with Xcode: run `node development/macos-v0.37/build.cjs`, then `bash development/macos-v0.37/.preview/package-dmg.sh --preflight`, then `bash development/macos-v0.37/.preview/package-dmg.sh`.

The GitHub Actions workflow macos-v037-dmg.yml attempts the same native build and publishes a downloadable artifact only if successful.

**Scope note:** checkpoints 02–04 strengthen the mathematical tests and scientific-tool compatibility rather than add general new operators. Existing simplify/normal/cancel semantics are retained. Mac hardware acceptance, Intel builds, worksheet round-trip, runtime portability, signed notarization and user approval remain mandatory. Ad-hoc signed test DMG is not suitable for frictionless public distribution.

**Do not merge into main without explicit user approval.**
