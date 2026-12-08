# Tensoria 0.51f — factored symbolic geometry (experimental)

**Branch:** \`development/geometry-v0.51f\`  
**Status:** implementation and local-test harness committed, **not a release**, **not yet verified using the real SymEngine WASM in this branch**.  
**GitHub Actions:** not used to build or test this stage. Existing workflows from earlier branches are retained but have not been invoked.

## Why

The established 0.51c kernel uses \`norm(e) -> expand(e)\` in many algebra operations. This can repeatedly turn compact rational geometry expressions into enormous expanded polynomials. The 0.51e block inverse helps with metric structure but does not change this symbolic-expression policy. The v0.51f prototype changes **the geometry evaluation path only**: it does not risk altering scalar simplification behavior throughout the shipped application.

## Delivered

- \`geometry-051f-experimental.js\`: geometry-local structural expression graph and bounded interning; exact cancellation of identical signed terms; exact common-factor extraction from structurally known products without expanding; factored Christoffel evaluation; derivative memoization; direct WASM differentiation without automatic expansion on expressions that do not contain arbitrary-function jets; preserves the existing chain-rule derivative for jet expressions.
- Bounded factor/simplify calls **before** geometric expressions enter later derivatives. An operation that does not shorten the result is rejected.
- Dedicated caches for factored Christoffel and Ricci results, keyed by the metric object, not stored in \`.tw\` snapshots.
- Intermediate-size guard (24,000 characters) and derivative-input guard (10,000 characters), with an actionable error. This guard does **not** replace a hard WASM memory limit or protect against allocations within one backend call.
- \`test-expression-graph-051f.cjs\`: offline mock backend unit tests (no WASM needed).
- \`test-factored-051f.cjs\`: exact mathematical comparisons against the unchanged v0.51c algorithm (real frozen SymEngine WASM required).
- \`benchmark-051f.cjs\`: independent cold-process timing, length, CAS call counts, WASM memory allocation and process memory snapshots; \`--kerr\` adds the expensive Kerr Christoffel test.

## Experimental commands

| Command | Meaning |
| --- | --- |
| \`christoffel_factored051f(i,j,k)\` | Factor-preserving Christoffel component, numeric 1-based indices |
| \`ricci_factored051f(i,j)\` | Ricci component from factor-preserving Christoffels |
| \`scalar_factored051f()\` | Ricci scalar using factored Ricci components |
| \`geometry_stats051f()\` | Geometry-local memoization and simplification statistics |

\`christoffel(i,j,k)\`, \`ricci(i,j)\`, \`RicciScalar()\`, and \`kretschmann()\` remain unchanged. The experimental commands are available only in a local Node process that explicitly loads the 0.51d, 0.51e, and 0.51f overlays; they are **not installed into the current macOS application**.

### How to run the tests on your Mac (no CI)

From the repository root:

\`\`\`bash
git switch development/geometry-v0.51f
node --check development/geometry-v0.51f/geometry-051f-experimental.js
node --check development/geometry-v0.51f/test-expression-graph-051f.cjs
node development/geometry-v0.51f/test-expression-graph-051f.cjs
node development/geometry-v0.51d/test-trace-051d.cjs
node development/geometry-v0.51e/test-structural-051e.cjs
node development/geometry-v0.51f/test-factored-051f.cjs
node development/geometry-v0.51f/benchmark-051f.cjs --once
\`\`\`

For an intentionally more expensive test:

\`\`\`bash
node development/geometry-v0.51f/test-factored-051f.cjs --kerr
node development/geometry-v0.51f/benchmark-051f.cjs --once --kerr
\`\`\`

The benchmark writes \`tensoria-051f-local-benchmark.json\` in your current working directory. It reports failed calculations explicitly; a timeout or memory error is not a pass.

## Mathematical and implementation safeguards

1. The sign and index convention of 0.51c is unchanged.
2. All factor/cancellation changes in the graph are algebraic scalar identities. Existing excluded denominator conditions must be retained by the metric/engine; v0.51f does not introduce a general assumptions solver.
3. For complex expressions the backend may decline factoring; we preserve the mathematically valid unexpanded expression instead of inventing a result.
4. This is a **bounded structural interning graph**, not yet a cross-engine persistent SymEngine AST/DAG with native expression handles.
5. Arbitrary-function derivatives use the legacy jet-aware derivative when \`TWJET\` identifiers appear. Full regression testing is required for all supported function dependencies.
6. No Kerr formulas or named-metric shortcuts are included.

## Pending before integration into v0.51g/h

- Execute real WASM mathematical tests and local cold-run benchmarks; these have not been run by this commit.
- Ensure changing the geometric representation does not interfere with all old algebra, tensor and \`.tw\` workflows.
- Investigate memory peaks inside SymEngine; the current JavaScript guard cannot catch an out-of-bounds access before the backend returns.
- If proven beneficial, integrate the strategy into the default Ricci paths, add a bounded planner, and retest full symbolic Kerr Ricci scalar/Kretschmann.
- Only after those gates should a combined macOS release candidate and DMG be created locally for final manual notebook testing.
