# Checkpoint 06 — automated UI verification and release checklist

**Status:** CI-ready experimental checkpoint, not a validated public or stable release.

## Implemented tests

1. Unit tests for the preview builder and the four new UI modules (cell navigator, results browser, geometry workbench, safety center).
2. An integrity audit that builds the **actual** Web preview into a temporary folder and SHA-256 compares every non-index baseline distribution asset with its copied counterpart, detecting accidental edits to the mathematics engine or bundled dependencies.
3. Automated headless **Chromium** UI smoke tests, run in a separate GitHub Actions job: palette, navigation, results dialog, insertion of an *unevaluated* geometry command, backup status panel, and narrow-window navigation drawer.

Chromium smoke tests use Playwright installed **inside CI**, not in the application or its runtime. The preview continues to require only Node.js and its bundled assets.

## Remaining release blockers (manual or additional coverage)

- Native Safari on macOS; Chromium/Firefox on Windows/Linux and mobile/touch layouts.
- Real worksheet save, close, restore, duplicate, import/export and .tw interoperability.
- Cancellation, syntax-error focus retention, stop-on-first-error and session recovery after forced Worker termination in the live browser.
- Detailed mathematical golden tests for geodesics, curvature, Lie/Killing, and difficult metrics.
- Localization review of French/Hindi and accessibility review using real screen readers.
- Tests for non-default languages, keyboard shortcut collisions, large 1000+ cell worksheets and storage quota failures.

**Do not merge PR #2 into main until these have been reviewed, tested, and the user explicitly approves.** Individual commits remain available as recoverable intermediate points.

## Commands

From the repository root:

~~~bash
node development/web-v0.3/test-ui-v03.cjs
node development/web-v0.3/test-cell-navigator.cjs
node development/web-v0.3/test-results.cjs
node development/web-v0.3/test-science.cjs
node development/web-v0.3/test-safety.cjs
node development/web-v0.3/test-preview-integrity.cjs
node web/test-all.cjs
~~~

Headless Chromium smoke test requires Playwright and its Chromium binary:

~~~bash
npm install --no-save playwright@1.56.1
npx playwright install chromium
node development/web-v0.3/test-browser.cjs
~~~

This browser dependency is for **tests only**. No npm install is needed by regular users of Tensoria Web.
