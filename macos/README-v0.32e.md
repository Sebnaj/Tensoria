# Tensoria v0.32e

Open **Tensoria.xcodeproj** on macOS with Xcode. This is a source project, not a notarized precompiled macOS app.

What's new:
- Run All stops at the first failed cell; ⌘Enter advances only after success.
- Timeout option in Settings → Calculations (180 seconds by default), which terminates the isolated engine process.
- 2×2 symbolic linear systems, limited equivalence-aware substitutions and stable ID-based output references.
- French and Hindi language options (unreviewed translations), alongside Spanish and English.

See [release notes](RELEASE-v0.32e.md) for precise syntax and limits. Test the app in Xcode before trusting it for scientific work.

## Quick test worksheet

```text
x := 2;
solve([u+v=3,2*u-v=0],[u,v]);
subs_equiv(x+y=H,y+x);
```

To test safe execution, place `loadmetric(blablabla` (without closing parenthesis) in a cell, then use Run All. Nothing after that cell should execute, and the caret should land at the end of the failed input.
