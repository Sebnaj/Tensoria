# Checkpoint 05 — Stability and packaging preflight

- Tests **Execute All stops at the first evaluation error** and never executes subsequent worksheet cells.
- Tests snapshot serialization, inspection and explicit reset via the real Node bridge.
- Isolated build checks protect the accepted macOS source project.
- Packaging checks for Xcode, Node, the machine architecture and a verifiable signed app bundle.
- DMG creation is a separate final step and does not overwrite previous user worksheets.

These are focused smoke tests, **not yet a proof of crash-recovery correctness**. Native cancellation, file-permission errors, disk full, portability of a dynamically-linked Node executable, and restore after power loss must be assessed on physical Macs.

Run `node development/macos-v0.37/test-stability.cjs` in the cloned preview environment.
