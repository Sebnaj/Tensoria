# Checkpoint 05 — Backup and recovery safety center

The preview adds a bilingual **Backups / Respaldos** control. This is a conservative **safety dashboard**, not a new backup format or automatic restore engine.

- Displays the number of cells, stale outputs, failed cells and unevaluated cells.
- Reports whether a local source draft can be detected (this is distinct from IndexedDB session persistence).
- Displays the application's own saved-status message without treating it as a guarantee.
- Delegates **Save**, **Export JSON**, **Export .tw**, **Duplicate** and **Recover** to the existing Web v0.2 functions, preserving their behavior.
- Asks for user confirmation before invoking Recover.
- Disables potentially unsafe actions while the engine is busy and notes that browser-local saves are not independent backups.
- Does not write to, purge, or migrate storage; does not silently restore sessions.

**Remaining work:** interruption/failure recovery under real browser conditions, indexedDB quota/permission failures, full Windows/Linux/Safari validation, cross-platform .tw round-trips.

Test with `node development/web-v0.3/test-safety.cjs` plus the existing web regression suite. Explicit user approval required before merging.
