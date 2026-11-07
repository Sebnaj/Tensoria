# Checkpoint 02 — Tensoria Web v0.3

**Experimental and awaiting real-device tests. No merge into main.**

Adds a read-only **Cells / Celdas** navigator with search by cell number, title, or source code. Selection focuses the corresponding editor. Includes keyboard navigation (Arrow Up/Down and Enter), Spanish/English interface labels, and limits for large worksheets.

No mathematical-engine or worksheet-storage code is changed.

Tests from repository root:

~~~sh
node development/web-v0.3/test-ui-v03.cjs
node development/web-v0.3/test-cell-navigator.cjs
node web/test-all.cjs
~~~

Manual verification pending: Mac Safari and other browsers, focus after worksheet changes, save/reload and mobile layout. Preview: `node development/web-v0.3/preview.cjs` (http://127.0.0.1:8766/).

Recovery: each Git commit remains accessible through the PR history. Do not merge without user approval.