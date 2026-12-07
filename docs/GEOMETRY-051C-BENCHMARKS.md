# Tensoria 0.51c — measured local benchmarks

**Environment:** Node.js 22.16.0; same frozen SymEngine WebAssembly backend and test hardware for both versions. Each measurement runs in a fresh process. Three repetitions for simpler cases; one for Kerr spot checks.

**Times are median calculation durations, excluding metric loading.** These are local development measurements, not release-certified benchmarks.

| Calculation | 0.51b | 0.51c | Speedup |
|---|---:|---:|---:|
| Sphere Ricci scalar | 12.90 ms | 13.02 ms | 0.99× |
| Sphere Kretschmann | 22.02 ms | 6.52 ms | 3.38× |
| Schwarzschild Ricci scalar | 83.45 ms | 66.22 ms | 1.26× |
| Schwarzschild Kretschmann | 585.57 ms | 91.88 ms | 6.37× |
| Flat FLRW Ricci scalar | 21.07 ms | 13.37 ms | 1.58× |
| Flat FLRW Kretschmann | 84.26 ms | 12.48 ms | 6.75× |
| Vaidya Kretschmann | 662.02 ms | 66.17 ms | 10.00× |
| Curved non-diagonal 2D Kretschmann | 20.52 ms | 7.67 ms | 2.68× |
| Reissner–Nordström Kretschmann | 6,505.04 ms | 503.77 ms | 12.91× |
| Kerr Γ^r_tt | 30.11 ms | 18.46 ms | 1.63× |
| Kerr Ricci R_tt | 6,411.19 ms | 5,687.98 ms | 1.13× |

## Full Kerr stress cases (0.51c, 512 MiB JavaScript heap)

- `loadmetric(kerr); RicciScalar()` **did not finish within 20 seconds**; the process was terminated by the external timeout. No full scalar result was verified.
- `loadmetric(kerr); kretschmann()` **did not finish**; the existing 120,000-character symbolic expansion guard rejected the calculation. This is a safe failure, not a successful computation.
- `ricci(1,1)` completed and returned exactly zero, but a single Ricci component is insufficient to verify the full Kerr vacuum equation.

## Exact symbolic targets verified by tests

- Schwarzschild: `K = 48*M^2/r^6`.
- Vaidya: `K = 48*M(v)^2/r^6`.
- Reissner–Nordström: `K = 48*M^2/r^6 - 96*M*Q^2/r^7 + 56*Q^4/r^8`.
- Flat FLRW: `K = 12*(a_second/a)^2 + 12*(a_prime/a)^4`.
- Unit sphere: `K = 4`.
- Non-diagonal, curved 2D metrics: independent symbolic answers checked.

No metric names are used to trigger a precomputed Ricci or Kretschmann result.

## Reproduction

Run from the extracted Web 0.51c directory:

```sh
node test-all.cjs
node benchmarks/compare-051c.cjs /path/to/0.51b /path/to/0.51c
node benchmarks/compare-051c.cjs /path/to/0.51b /path/to/0.51c --stress
```

For the stress cases, the benchmark reports a failure or timeout instead of fabricating a mathematical result.
