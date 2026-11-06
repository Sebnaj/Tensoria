# Mathematical engine convergence

The macOS application bundles JavaScript engine modules inside `macos/TensorWorksheetMac/Resources/Engine/`. The web application runs corresponding modules inside `web/dist/`.

As of this handoff, both copies remain present because the native app bundles resources differently from the browser. Avoid editing only one copy without verifying mathematical parity. A future refactor should produce artifacts from a single `engine/` source directory and add cross-platform golden tests. Do not mistake duplicated code for a unified build.

Current correctness/performance limitations include large symbolic Kerr intermediates, noncanonical Weyl² output despite equivalence tests, unreviewed French/Hindi localization, and real-device cancellation validation.
