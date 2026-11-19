# Tensoria 0.50 (DMG)

One-time GitHub Actions **unsigned, ad-hoc signed** macOS distribution build,
from the exact 0.46LF local project payload and the macOS v0.45 repository baseline.

**Frozen features:** math engine, metric presets, worksheets, and the accepted
0.46LF behavior. The known Markdown `$x$`-alone display issue remains unchanged.

The workflow runs on `macos-26`, builds a Release app with the stable bundle ID
`org.tensoria.mac`, embeds a Node.js runtime, and creates a drag-to-Applications
DMG artifact. It deliberately does NOT notarize or Developer ID-sign the DMG;
Gatekeeper may require a user-authorized first opening. No permanent workflow
changes are made on `main` or any existing development branch.

Source payload SHA-256: `5e3b347988b33613bdfaffc5e1685da485e5ce75f73c490ff210da83f7adf4cc`.