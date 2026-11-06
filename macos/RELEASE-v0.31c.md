# v0.31c release notes

## Incident
On v0.31b, rapidly scrolling with a trackpad over a worksheet containing FLRW Kretschmann, Ricci and Einstein results caused a sustained main-thread CPU hang. LLDB samples showed `AttributeGraph`, `_LazyLayout_Subviews`, `LayoutProxy.size(in:)` and `AXAttributedStringConvert`; this is evidence of heavy SwiftUI view/layout work, not definitive proof of a particular bug.

## Changes
- Replaced the recursive SwiftUI `MathSequenceView` / `MathAtomView` output tree with a single `NSViewRepresentable`-backed AppKit math canvas and scroll view.
- Parse and measure mathematical expressions once per unique LaTeX + font size in a bounded cache.
- Keep fractions, scripts, radicals, matrices, and full-height delimiters.
- Use a bounded output viewport to keep worksheet layout stable; nested scrolling is native AppKit rather than SwiftUI.
- Avoid passing large result strings into the SwiftUI accessibility label. Copy Output / Copy LaTeX remain available.
- Avoid unconditional NSTextView full-text attribute changes during unrelated SwiftUI updates; update when text or editor style changes.
- No changes to math kernel, component outputs, tab handling or worksheet save format.

## Validation
- Swift frontend parse: passed (not a full macOS type-check or build).
- Existing Node engine and geometry regression tests: passed.
- Actual Xcode compile and repeated trackpad-scroll test: pending.

## Mac acceptance test
1. Build in Xcode and open a new worksheet.
2. Execute `loadmetric(flrwflat);`, `kretschmann();`, `Ricci{_a _b};`, `Einstein{_a _b};`.
3. Scroll quickly up/down with trackpad for at least 30 seconds; check if CPU returns to idle and memory stabilizes.
4. Confirm matrix parentheses, fractions, scripts, copy actions, and output font size still work.
5. Repeat in a second worksheet; verify the tabs remain independent.

No full resolution should be claimed before these tests pass on macOS.
