# Tensor fields in v0.9

Begin new tensor worksheets with an explicit frame:

```text
dim := 4;
coord := (t,r,theta,phi);
metric([-1,1,r^2,r^2*sin(theta)^2]);
u{^a} := [1,0,0,0];
w{_a} := [-1,0,0,0];
```

Dimension must match the coordinate count. This release accepts dimensions 2–4 and tensors of ranks 1–4. Each array axis has exactly dim entries. Coordinate names become protected from scalar assignment. Use `restart;` before changing the frame. Algebra-only worksheets do not require a frame. The older metric([coordinates], [diagonal]) syntax can initialize one for compatibility, but cannot switch to a different frame without restart.

## Fixed slots

`T{^a _b}` means slot 1 upper, slot 2 lower. Changing to `T{_a ^b}` lowers slot 1 and raises slot 2; it does NOT transpose the tensor. Labels other than coordinate names are dummy/free symbolic indices. Coordinate names and numeric indices select fixed components.

```text
T{^a _b} := [[1,2,0,0],[3,4,0,0],[0,0,5,0],[0,0,0,6]];
U{^a ^b} := g{^b ^c}*T{^a _c};
T{^a ^b};
T{^a _a};
```

The metric g is provided by metric(...); its inverse is g{^a ^b}. Variance changes are automatic per slot. Explicit assignment to the same name with a different variance is also supported and replaces its stored representation. Its rank stays fixed. Define a different name to retain both representations. No symmetry is assumed.

On assignment, free labels on the RHS must match the LHS with the same variances. RHS components are reordered to the LHS slots. Thus `S{^a _b}:=T{_b ^a}` deliberately exchanges slots after the requested variance changes. Simply renaming both free labels changes no components.

## Operations

```text
v{^a} := [0,r,0,0];
W{^a} := 2*u{^a}+v{^a};
P{^a _b} := u{^a}*u{_b};
u{^a}*u{_a};
T{^a _b}*v{^b};
components(T{^a _b});
```

Multiplication performs outer products and Einstein contractions. A repeated label must occur exactly twice, once upper and once lower. Sums must have matching free labels and variances. Scalar multiplication and division are supported. Component arrays use coordinate order; matrix rows are slot 1 and columns slot 2. components(...) returns nested arrays. `T{^1 _2}` and `T{^t _r}` select the same component for coord=(t,r,theta,phi). Numeric components range from 1 to dim. Coordinate names always mean fixed components; use other letters such as a,b,c for abstract indices. Repeating a fixed index does not imply summation: T{^t _t} is one component, while T{^a _a} is a trace. Partial selection such as T{^t _b} returns the remaining indexed vector. `u{^r ;r}` and `u{^2 ;2}` select the same covariant derivative component if r is coordinate 2. Whole-tensor definitions require abstract free indices; individual component assignment is not supported yet.

Tensor expressions support simplify, expand, factor, collect, diff and subs componentwise through the existing scalar commands. diff is a partial derivative; it is not a covariant derivative. Existing scalar simplification limitations still apply: equivalent contractions can display in a nonminimal form.

## Covariant derivatives

```text
T{^a _b ;c};
u{^a ;a};
g{_a _b ;c};
```

`;c` appends a lower derivative slot. This uses the metric's torsion-free Levi-Civita connection: a +Gamma contribution for each upper slot and a -Gamma contribution for each lower slot. The last example is metric compatibility and should give a zero component array where the metric is nonsingular. Additional derivatives may be written `;c;d`, within the rank-4 limit; they are evaluated in written order. No custom connection, torsion, density weights or non-coordinate bases are implemented.

Declare arbitrary-function dependencies with difalias before defining tensor fields. Components are evaluated snapshots, not live formulas linked to other tensors. Redefining a metric or another tensor does not retroactively update previously assigned component arrays. Run all reconstructs them in worksheet order.

## Full metrics

After dim and coord, metric accepts either a diagonal vector or a symmetric square matrix:

```text
restart;
dim := 2;
coord := (x,y);
metric([[1+4*x^2,2*x],[2*x,1]]);
scalar();
```

This non-diagonal example is flat and returns zero scalar curvature. Inversion uses cofactors for full matrices and a separate diagonal path. A zero determinant is rejected; a symbolic determinant carries a nonzero condition. It is displayed with the metric definition only, and retained internally for downstream calculations. This is not an exhaustive assumptions/domain system. Large symbolic full matrices remain limited by the engine and the worker timeout.

## Worksheet state

Each browser tab has its own worker/kernel. Run all (Command+Shift+Enter on Mac) resets and evaluates that worksheet in order. `restart` and `restart()` clear scalar definitions, tensor definitions, function dependencies, dimension, coordinates, metric/caches, and percent history in that worker; they do not affect another tab. Source is not deleted. Command+Enter executes only the selected cell using the persistent kernel. output(3) recalls its third cell's saved last result; output(3,2) selects the second result. Changes mark dependent results outdated; use Run affected or Run all. Worksheets have separate saved sessions. Tabs are restored from those sessions; use Export for portable backups.

Greek coordinate and symbol names (theta, phi, alpha, beta, mu, etc.) render as LaTeX letters. Tensor slot scripts are rendered in written order.
