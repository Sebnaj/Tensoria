# Worksheets, dependencies, shortcuts and metric presets

## Execution and dependencies

Run cell keeps the current worksheet kernel. Run all resets it and evaluates source in displayed order. Run affected reruns the selected cell and outdated/dependent cells in dependency order. Frame changes, function declarations, preset loads, removed definitions, duplicate assignments, cycles or percent-history workflows can require a full rebuild; the UI reports this.

Dependency detection is conservative: source identifiers, implicit metric/frame dependencies and saved-output references are tracked. It may flag extra cells. Outdated output(n) references and stale definitions are blocked. No recalculation happens merely because you type. If you intentionally redefine the same symbol in several cells or execute cells out of order, use Run all to establish a reproducible state.

`output(3)` recalls the last mathematical result in the currently numbered cell 3. `output(3,2)` recalls its second result. Editing or deleting dependencies invalidates those results. Inserting/deleting cells can change numeric references; review the source numbers. `%`, `%%` and further percent signs use successful execution history rather than physical source lines. `restart` clears the current worksheet's definitions, tensors, frame, caches and results without deleting source.

Successful cells commit atomically; a failed cell's kernel changes are rolled back. Stop/timeout returns to the last completed saved session. Imported or recovered drafts can have source newer than the restored kernel: those results are marked outdated and must be recalculated.

## Keyboard shortcuts

Settings are stored per browser, not embedded as mandatory bindings in exported worksheets. Use Mod for Command on Mac / Control elsewhere, or explicit Meta, Control, Alt and Shift. Supported keys are letters, digits, Enter and F1–F12. Blank disables an action. Duplicate bindings are rejected. A physical letter key is recognized even when Option changes its typed character. Shortcuts do not run while settings dialogs are open or while composing text.

The Save worksheet action saves in the current browser. Export makes a portable file. Neither action uses the browser's Save Page dialog.

## Built-in metrics

All four-dimensional spacetime presets use signature (-,+,+,+).

| Command | Coordinates | Metric/dependencies |
|---|---|---|
| loadmetric(minkowskicart) | t,x,y,z | diag(-1,1,1,1) |
| loadmetric(minkowskispherical) | t,r,theta,phi | diag(-1,1,r²,r² sin²(theta)) |
| loadmetric(schwarzschild) | t,r,theta,phi | diag(-F,1/F,r²,r² sin²(theta)), F=1-2M/r |
| loadmetric(flrwflat) | t,x,y,z | diag(-1,a²,a²,a²), a=a(t) |
| loadmetric(sphere2) | theta,phi | diag(1,sin²(theta)) |

Preset loading initializes dim and coord. It does not silently discard an existing, different coordinate frame: use restart or a new worksheet first. Metric parameters such as M are symbolic unless assigned before loading. Built-in preset names cannot be overwritten.

## Save a custom preset

In Popular metrics, enter:

- Command name: for example `mypolar` (letters, digits, underscores; start with a letter).
- Display name: `Polar plane`.
- Coordinates: `r,theta`.
- Function dependencies: blank, or declarations such as `a(t), Phi(t,r)` using those coordinates.
- Diagonal or symmetric matrix: `[1,r^2]`.

Click Save preset, then Insert loadmetric cell. Execute `loadmetric(mypolar);`. Custom presets are shared by worksheets in this browser and included in worksheet exports. Updating a preset marks potentially affected metric results outdated; Run affected rebuilds them. A preset stores mathematical expressions and dependency declarations, not arbitrary executable code. Coordinate count, matrix shape and supported expression syntax are checked; singularity and symmetry are checked when it is loaded.

To adapt a built-in, select it, change the command name and save. To edit a custom preset, select it, change its fields and save under the same name. Export a worksheet before replacing a preset if you want a separate backup.
