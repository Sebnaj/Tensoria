# Tensoria v0.35 release notes

**Status: source release for macOS acceptance testing; no native Xcode build certified here.**

This release extends v0.34 with conservative component differential geometry: `riccisquared()`, `weylsquared()`, `divergence()`, `dalembertian()`, `laplacian()` and `checkcontractedbianchi()`. Existing Weyl and Bianchi operators remain intact. `savemetric(name)` and `listmetrics()` register active validated metrics in the user's persistent native library, rejecting all duplicate names including case variants and built-ins.

The worker's successful-cell metric registrations are returned to Swift for persistence; failure is handled without silently overwriting the library. Note `savemetric` is a one-time operation and will reject reexecution once the name exists. Help includes commands and examples in four languages, with translations pending review.

See `README-v0.35.md` for conventions, limits, tests and examples. `Result exceeds the prototype size limit` is replaced with an explicit diagnostic mentioning the 120,000-character internal safety stop. This is **not** a solution to Kerr expression growth or a verification of the cancellation button.
