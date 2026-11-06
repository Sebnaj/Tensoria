# Tensoria v0.28: mathematical details

## Covariant differential Bianchi identity

The new `checkbianchi2()` checks

\[R^a{}_{bcd;e}+R^a{}_{bde;c}+R^a{}_{bec;d}=0.\]

The covariant derivative includes one Christoffel term for each of the four Riemann tensor slots and a partial derivative. The checker is dimension-aware, memoizes intermediate derivatives, avoids repeated cyclic orbits, reports the first nonzero residual, and requires explicit opt-in above 256 component positions. Numerical order of indices in diagnostics is 1-based.

## Verified intrinsic symmetry

The existing `symmetry(T,i,j)` and `antisymmetry(T,i,j)` verify a pair relation componentwise. v0.28 reuses the recorded relation for component reads when the requested variance matches the tensor's declared variance. Antisymmetry with identical selected component indices returns zero. Raising/lowering with the active metric remains available through the existing tensor engine.

## Independent Einstein-contraction scopes

`tensorproduct(A,B)` evaluates `A` and `B` independently before forming their tensor product, so internal dummy indices are not shared accidentally. This gives the same mathematical result as capture-avoiding renaming of dummies. It deliberately does not introduce implicit renaming of syntactically invalid unscoped products.

## Explicit limitations

No general symbolic rewrite engine for tensor polynomials has been added. `checkbianchi2()` is a *componentwise checker*, not an abstract Bianchi rewrite rule. Large symbolic metrics may still be expensive. The existing tensor symmetry system supports verified pair symmetries; general representation-theoretic symmetry types are future work.
