# Tensoria macOS v0.38b — Tabs, cell deletion and persistence

Experimental branch based on `development/macos-v0.38`. Do not merge without real macOS acceptance.

## Changes
- ⌘T opens a new worksheet tab, while ⌘N retains its existing new-worksheet behavior.
- ⌘1–⌘9 select the corresponding visible worksheet tab (disabled if absent).
- Double-clicking the tab title opens the existing rename dialog.
- ⌘Delete is configurable as `deleteCell`, and is disabled while an NSTextView is editing a cell. The toolbar trash action remains available.
- Deleting a selected cell saves an undo snapshot, invalidates the dependent symbolic state, and selects a surviving cell. It is disallowed while the engine is busy.
- Save serializes the clean document with the final filename and file URL before writing atomically.
- The preceding v0.38 patch selects a surviving tab before removing a closed tab and blocks closing during calculation.

## macOS manual acceptance — required
1. Create three tabs using ⌘T; check ⌘1, ⌘2, ⌘3 and unavailable ⌘9.
2. Double-click the middle tab title, rename it, and verify tab/sidebar labels.
3. Type text in a cell and press ⌘Delete: confirm macOS text editing behavior is preserved and the cell remains.
4. Select a cell without editing text and press ⌘Delete: confirm exactly one cell is removed. Use Undo Cell Removal to restore.
5. Verify the last remaining cell cannot be deleted; test deletion of a middle cell and check subsequent dependent outputs are marked stale.
6. Save As a new .tw, verify title and unsaved indicator; edit, ⌘S, close/reopen and confirm cells, outputs and title survive.
7. Close first, middle, last, and only remaining tabs; check no crash and no invalid focus.
8. Run a long calculation and try to close a tab or delete a cell: operations should be blocked until completion/cancellation.
9. Change the configurable delete shortcut and check conflicts with ⌘T/⌘1–⌘9 are rejected.
10. Run native Xcode build and previous mathematical regression suite. Check no changes to stable v0.36, v0.37 or main.

**Status:** Source committed; native compile, runtime regression and user acceptance not yet verified. No signed/notarized DMG claimed.
