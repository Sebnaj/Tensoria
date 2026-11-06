# Checkpoint 03 — Tensor and GR dynamics regression

Adds independent `bridge.cjs` runtime checks for:
- Affine geodesic equations in 1+1 Minkowski.
- Lie derivative of `t^2+x` along the timelike translation vector.
- Killing-equation verification in Minkowski and Schwarzschild.
- Covariant parallel transport and geodesic deviation in flat spacetime.

All tensors retain the existing `(-,+,+,+)` conventions and existing covariant/contravariant component ordering. This checkpoint strengthens tests; **it does not add higher-rank operators or ODE integration**.

Run `node development/macos-v0.37/test-tensor.cjs` after building the preview.
