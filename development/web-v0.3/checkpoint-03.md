# Checkpoint 03 — searchable results (experimental)

A new **Results / Resultados** dialog lists calculated results from the visible worksheet. Users can find a result by cell number, cell label, worksheet source or rendered mathematical text.

Available actions: go to source cell, copy the original result, copy original LaTeX and send the result to a new cell. **The copy and insertion actions are delegated to Web v0.2's existing result buttons** rather than reimplementing symbolic formatting or session mutation.

Results marked stale are clearly indicated; reuse and copy actions are disabled for them until recalculation. The explorer reads the current rendered UI, does not store additional copies of results, does not change symbolic engine modules and cannot independently execute calculations.

Tests (repository root):

~~~sh
node development/web-v0.3/test-results.cjs
node development/web-v0.3/test-ui-v03.cjs
node development/web-v0.3/test-cell-navigator.cjs
node web/test-all.cjs
~~~

Manual verification pending: render and copy complex LaTeX, 1–2000 cell workloads, correctness of results across worksheet switching, stale-result behavior, accessibility of dialog actions, browser permissions for clipboard, Safari and other browsers. Until then: **draft only, do not merge into main**.
