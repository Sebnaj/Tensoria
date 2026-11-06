# Tensoria v0.31d — targeted UI hang investigation

## Evidence and status

The user reproduced a sustained CPU hang during rapid trackpad scrolling in a worksheet with `loadmetric(flrwflat)`, `kretschmann()`, `Ricci{_a _b}`, and `Einstein{_a _b}`. Instruments captured a **Severe Hang** with the majority of samples on the main thread in SwiftUICore / AttributeGraph. With system libraries hidden, `SyntaxEditor.updateNSView` accounted for ~276 ms (1.7%) of 16.32 seconds sampled. Thus **the profiler does not establish that the editor is the root cause**. The v0.31c renderer change had not resolved the hang.

## Scope of v0.31d

1. Worksheets containing up to **32 cells** now use a stable, ordinary `VStack` rather than `LazyVStack`; large worksheets retain lazy view creation. This is a targeted test against the observed `_LazyLayout_Subviews` and `sizeThatFits` CPU cost, not a claim that SwiftUI itself is defective.
2. `SyntaxEditor.updateNSView` only assigns AppKit background and insertion-point colors when the editor theme actually changes. The existing content/style guards are preserved.
3. `NSTextView` delegate only writes the binding when the source string differs.
4. The chalkboard background is a solid color for now, as requested; this removes a geometry-dependent tiled image on each surface while texture is deferred.
5. Optional debug instrumentation: in a **Debug** Xcode run, set environment variable `TENSORIA_PROFILE_UI=1` in the scheme to log an editor's `updateNSView` call count every 200 invocations. Leave it off for normal usage.

No math-engine changes, worksheet-format changes or new mathematical features. Verify Identity remains hidden and `symmetry()` remains reserved for future abstract mode.

## Validation in this environment

- Swift source **syntax parsing** passed. Full SwiftUI/AppKit type checking and compilation require macOS/Xcode.
- The 12 Node `*test.cjs` scripts and `geometry-regression-v031.cjs` passed. These checks do **not** exercise macOS scrolling.
- The source package is based on v0.31c; the earlier bugfixes for independent worksheet tabs are retained.

## Required macOS acceptance test

1. Build in Xcode and execute the four FLRW cells listed above.
2. Scroll the full page rapidly with the trackpad, repeatedly. Check responsiveness and CPU after scrolling stops.
3. Navigate between tabs, confirm isolated worksheet content, and verify math matrices still show correct delimiters.
4. Also test a worksheet with **more than 32 cells**; it uses the lazy path.
5. If the hang persists, profile v0.31d again and compare `SwiftUICore` samples. Do not consider this resolved until confirmed in Instruments and user testing.
