# Checkpoint 04 — Scientific inspection and algebra trail

Tests the v0.36 scientific-inspection IPC against the isolated v0.37 engine and checks native source still exposes:
- History and document checkpoints.
- Scientific Objects.
- Performance.
- Algebra Trail.

No SwiftUI panels have been silently replaced. Rendering and interactive native use still need Xcode acceptance testing on the target Mac. This checkpoint establishes automated structural continuity and bridge compatibility, rather than claiming a new visual inspector.

Run `node development/macos-v0.37/test-scientific-tools.cjs`.
