# Tensoria v0.31b — worksheet tab stability hotfix

## Reported problem

Clicking `+` beside **Untitled Worksheet** freezes the UI in v0.30 and v0.31. The original cause has **not** been reproduced in a macOS debugger; the code changes below remove concrete unsafe cross-document pathways and unnecessary creation-time work, but the user's Mac must confirm the hang is resolved.

## Changes from v0.31

1. **Document-scoped editor bindings.** `sourceBinding(id:documentID:)` reads from the specified document; a delayed AppKit edit callback can only write if that document is still selected. The old binding looked up its cell from whichever document happened to be selected at callback time.
2. **Document-scoped editor identity.** The worksheet ScrollView uses `.id(model.selectedID)`, so SwiftUI recreates AppKit text editors when changing tabs, rather than recycling a text view from another document.
3. **Safe focus callbacks.** `focusCell(_:in:)` ignores callbacks from text views owned by a previous document. Deferred focus is rechecked before making the text view the first responder.
4. **New-document fast path.** `newDocument()` creates one blank cell, selects it, resets inspector and checkpoint state in memory, and schedules one autosave. It no longer runs `select()` (which performs synchronous history access), nor schedules autosave twice. A new worksheet is disallowed while global execution is busy; the status bar explains why.
5. **Unique untitled names** are based on the highest existing Untitled Worksheet number, instead of the number of open worksheets.
6. Brought a legacy regression test into alignment with v0.31's `checksymmetry()`/`checkantisymmetry()` semantics.

## What did not change

No changes to the symbolic tensor engine, geometry code, appearance, preferences, History/Objects/Performance, saved `.tw` format, or proposed v0.32 features. Verify Identity remains hidden; chalkboard texture remains deferred.

## Tests

- Swift front-end syntax parse of all Swift sources.
- Existing Node bridge/geometry regression tests.
- New source-level tab-boundary regression checks (`node worksheet-tabs-regression.cjs`).

**Limitation:** The Linux environment cannot launch the actual SwiftUI macOS app or reproduce the user's freeze. Successful tests do **not** certify that the issue is solved in Xcode. If the issue persists, collect an Xcode **Debug → Pause** stack trace while the app is frozen to identify the blocking call.

## macOS acceptance test

1. Open v0.31b; click `+` beside the current worksheet. The new worksheet should appear and be editable immediately.
2. Type `a := 17;` in worksheet A and `a := 23;` in worksheet B; run each, switch back and forth, and verify independence.
3. Repeat the `+` action 5–10 times, including after a long calculation, and check that the old worksheet's source is unchanged.
4. Save and reopen both worksheets; verify their definitions and symbolic states remain independent.
5. Verify ↑/↓ and ⌘Enter still navigate correctly within each worksheet.
