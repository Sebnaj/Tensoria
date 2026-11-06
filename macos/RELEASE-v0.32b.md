# Tensoria v0.32b — Help, Algebra Trail, Mathematical Regression and Metric Display

Built from v0.32a, retaining the v0.31d UI stability changes.

## New in this release

1. **Help** tab in the right inspector, alongside Metric / Symbols / Session. It has a searchable catalog with examples and short explanations of supported commands. The catalog is meant to be maintained with new releases. The abstract algebra module and Verify Identity are not advertised as available.
2. **Default simplification in Settings → Calculations:** None, Basic (default), Advanced. This is a `UserDefaults` setting applied when opening a fresh engine session or using Run All; when a worksheet explicitly contains `simplification(...)`, that statement controls subsequent cells in the worksheet. An already-restored snapshot retains its actual symbolic state until recalculation.
3. **Algebra Trail** in Scientific Tools: a visual, chronological display of algebra-transforming commands already executed in the active worksheet, showing actual input and actual recorded output and timings. This is NOT a record of every internal simplifier rewrite step. The historical output is read from existing `.tw` results without changing the file format.
4. **Metric inspector display fix:** Internal placeholders such as `TWJET0**2` now display as `a(t)^2`. The engine bridge transforms matrix entries to human-readable text only for the inspector; the underlying expressions, function jets, metric and session snapshot remain unchanged. The view has a compatibility fallback for old stored metric metadata.
5. **Regression tests:** `regression-032b-test.cjs` covers FLRW metric presentation and snapshot restoration plus default simplification and worksheet overrides. `math-reference-032b-test.cjs` checks unit two-sphere scalar and Ricci, Schwarzschild scalar, and FLRW Kretschmann expression structure. The old engine regression suites are retained.

## Limitations and pending work

- No complete tensor-identity verifier (temporarily removed), no abstract tensor worksheet, no Levi-Civita / Hodge yet.
- Factorization/normalization remain limited to algebraic cases supported by the v0.32a engine.
- Changing the preference affects future fresh execution (Run All), not the already-calculated contents of a saved worksheet until recalculated.
- Mathematical reference checks are **not** full verification of Kerr, LTB, Vaidya or Szekeres field equations.
- The chalkboard texture remains deferred. The interface retains the validated solid-green style.
- Source passed Swift syntax parsing and Node engine regression tests in a Linux tool environment. A full macOS AppKit/SwiftUI compilation and real trackpad UI validation **have not been performed** here. Do not treat this as final stable v1.0.

## Recommended Mac checks

1. Build in Xcode; open Help and search `collect`, `tensorproduct`, `loadmetric`.
2. In Preferences → Calculations, confirm `Basic` is initially selected. Switch to `Advanced`, Run All in a new worksheet, then verify its behavior. Switch back to `Basic`.
3. Execute `loadmetric(flrwflat);` and check the right-hand matrix and `ds²` show `a(t)^2`, without `TWJET0`. Close/reopen the `.tw` and check again.
4. Execute `collect`, `factor`, `expand` in separate cells; open Scientific Tools → Algebra Trail and confirm actual inputs and outputs appear in worksheet order.
5. Repeat the FLRW + Kretschmann + Ricci + Einstein trackpad scrolling stress test to guard against regressions of the v0.31d freeze.
