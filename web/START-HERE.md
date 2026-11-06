# Tensoria Web v0.2 — Windows / Linux / Mac

Uses the same mathematical engine modules as Tensoria macOS v0.36. Requires Node.js installed; starts a local server at http://127.0.0.1:8765/.

For complete feature and validation notes, see README-WEB-PARITY.md.

# Tensor Worksheet v0.9 — start here

## Launch on your Mac

1. Export a backup from your existing worksheet before updating.
2. Stop its Terminal server with Control+C.
3. Extract the entire new ZIP. Keep the folder together.
4. Open Terminal, type `cd `, drag the extracted TensorWorksheet-v0.9 folder into Terminal, and press Return.
5. Run `node server.cjs` and open http://127.0.0.1:8765/ if it does not open automatically.
6. Keep Terminal running; Control+C stops the server.

Your existing Node installation is sufficient if it runs the previous package. No npm install, Python, administrator privileges or online calculation service is required. The optional Start-Tensor.command file is included. This package is a local web application, not a signed native app or DMG.

## Bring existing worksheets

Use the same browser, address and port as before. The single-worksheet v0.7 save is imported. The supplied tabbed patch's `tensor-worksheets-v2` source collection is migrated into separate saved worksheets; its original storage is retained. Calculations from that patch were held only in memory, so migrated source must be run once to build saved outputs.

Older JSON worksheet exports are accepted. New exports contain source, successful outputs, definitions, dependencies, geometry caches, result history and custom metric presets. A damaged or incompatible session is rejected and its source retained for Run all. Conflicting custom preset names in an imported file are rejected rather than overwriting an existing definition.

## Save and recover

- **Save worksheet** or **Command+Option+S** saves source and the current symbolic session in this browser.
- **Export** downloads a portable JSON backup. Use this for moving to another computer/browser and for durable backups outside browser storage.
- Worksheets autosave. Reloading restores the last completed session, and recent source edits are recovered from a separate draft when available.
- **Recover previous save** opens the previous saved checkpoint as a separate worksheet.
- Tabs switch between saved worksheets. Double-click a tab to rename it. Close hides a tab; the worksheet remains in the Saved worksheets menu.
- New and Duplicate create separate worksheets. Definitions are isolated between them.

Closing or clearing browser storage removes browser-local data. Private browsing and storage quotas can prevent persistence; the app reports save failures. An in-progress calculation and transient error messages are not resumed after closing the browser. If another tab edits the same worksheet, stale writes are rejected; duplicate or export your work before switching.

## Shortcuts

Open **Keyboard shortcuts**, below Command reference, to customize them. Mod means Command on Mac and Control elsewhere.

| Action | Mac default |
|---|---|
| Run selected cell | Command+Enter |
| Run all | Command+Shift+Enter |
| Run affected | Command+Option+Enter |
| Save worksheet | Command+Option+S |
| Insert above | Command+J |
| Insert below | Command+K |
| New worksheet | Command+Option+N |

A browser or operating system may reserve a combination; remap it if necessary. The corresponding buttons remain available.

## Popular metrics

Open Popular metrics below Keyboard shortcuts, then choose or create a preset. Insert its command into a cell and execute it:

```text
loadmetric(minkowskicart);
```

See WORKFLOW.md for built-in names and custom presets. For a quick curvature demonstration, open example 10, Curvature tensors.
