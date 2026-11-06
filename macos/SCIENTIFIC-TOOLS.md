# Scientific Tools: Implementation notes

The macOS UI is `TensorWorksheetMac/TensoriaScientificTools.swift`; the model integrations are in `TensorWorksheetMacApp.swift`.

The bridge exposes two new JSON-line request types:

- `inspect` with an optional `snapshotString`: returns `inspection` (objects and performance counters). The runtime may restore the persisted engine state once but does not rerun source code.
- `verify` with `snapshotString`, `left`, `right`, and `maxComponents`: creates a **separate** `TensorKernel` and `WorksheetSession`, imports the snapshot, compares scalar or indexed tensor expressions, and returns `verification` (verified flag, tested count, rank and up to 10 failures). Invalid rank/free indices or too many components are explicit errors.

`runAll`/`runCell`/`runAffected` responses now include `inspection`, so object lists and performance indicators can update automatically. `scientific-tools.js` is required by `bridge.cjs`; it is included under the existing Xcode Engine folder reference.

The History tool stores up to 20 atomic-written JSON checkpoints per document UUID, separate from crash recovery, before replacing current state. Its restore preserves the currently opened file URL and safely stops the previous engine bridge, so the restored symbolic snapshot can be used on the next calculation.

Limitations: Python/SwiftUI tests are not a substitute for Xcode compilation. A full-document checkpoint may be large for a worksheet containing large symbolic snapshots. There is no cross-machine history synchronization. Memory values are sampled per Node process, not continuously polled. A zero residual indicates that the engine's current component simplifier reduces it to zero, not a proof under every possible branch/assumption.
