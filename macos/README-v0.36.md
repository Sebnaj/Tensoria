# Tensoria v0.36

macOS Xcode source build continuing Tensoria v0.35, adding component-wise GR dynamics: `geodesics()`, `liederivative()`, `killingequations()`, `checkkilling()`, `paralleltransport()`, `geodesicdeviation()` and `covariantlaplacian()`. See `RELEASE-v0.36.md` for syntax, conventions, limitations and checks. No native macOS/Xcode build was performed in this environment.

Open `Tensoria.xcodeproj` in Xcode. The `TensorWorksheetMac/Resources/Engine/gr-dynamics-036.js` script is loaded by `bridge.cjs` after the v0.35 engine extensions. Existing command behavior is retained.
