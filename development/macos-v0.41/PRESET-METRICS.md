# Tensoria v0.41: six new built-in GR metrics

Use the listed loadmetric(name) command in a new worksheet; restart() before switching coordinate charts. Every metric uses signature (-,+,+,+), with G=c=1. loadmetric defines an ansatz and functions, but DOES NOT silently impose Einstein, Schouten-Codazzi, matter equations or branch constraints.

## Szekeres-Szafron general (loadmetric(szekeresszafron))

Coordinates: (t,z,x,y).

ds²=-dt² + exp(2 alpha(t,z,x,y)) dz² + exp(2 beta(t,z,x,y)) (dx²+dy²).

Independent arbitrary functions alpha(t,z,x,y), beta(t,z,x,y). No beta_z restriction: this is the **parent exponential ansatz prior to branching** into beta_z != 0 (class I) or beta_z = 0 (class II). L_t is not constrained.

## Class I (loadmetric(szekeresI))

Coordinates: (t,z,x,y).

ds²=-dt²+((Phi_z+Phi*nu_z)²/(eps-k(z))) dz² + Phi(t,z)²*exp(2*nu(z,x,y))*(dx²+dy²).

Declared symbolic functions: Phi(t,z), nu(z,x,y), k(z). eps is the discrete parameter epsilon in {-1,0,+1}. This is the **compact kinematic class-I ansatz** before applying all field equations.

To recover the canonical exact Szekeres-Szafron class I subfamily, additionally impose

exp(-nu(z,x,y)) = [(x-P(z))²+(y-Q(z))²+eps*S(z)²] / (2*S(z)).

The quadratic relation, beta_z != 0, eps-k>0, and the evolution equations are NOT imposed automatically by loadmetric. This compact form avoids overflowing the symbolic WASM runtime when expanding P,Q,S derivatives during metric initialization.

## Class II (loadmetric(szekeresII))

Coordinates: (t,z,x,y).

ds²=-dt²+(lambda(t,z)+Phi(t)*S2(z,x,y)*C(x,y))² dz² + Phi(t)²*C(x,y)² (dx²+dy²).

C(x,y) = 1/(1+k0*(x²+y²)/4).

S2(z,x,y)=U(z)*(x²+y²)/2+V1(z)*x+V2(z)*y+2W(z).

Free functions: Phi(t), lambda(t,z), U(z), V1(z), V2(z), W(z). The symbolic constant k0 is intended as 0,+1,-1. beta_z = 0 follows from this metric. Differential evolution constraints are not silently applied.

## LTB (loadmetric(ltb))

Coordinates: (t,r,theta,phi).

ds²=-dt²+R_r(t,r)²/(1-k(r)) dr²+R(t,r)²*(dtheta²+sin(theta)² dphi²).

Free functions: R(t,r), k(r). Relative to the 1+2E(r) energy convention, k=-2E. The mass/density/evolution equations and no-shell-crossing conditions are not implied by just loading g_ab.

## Kerr (loadmetric(kerr))

Coordinates: (t,r,theta,phi), Boyer-Lindquist.

Sigma=r²+a²*cos(theta)², Delta=r²-2*M*r+a².

g_tt=-(1-2*M*r/Sigma), g_tphi=-2*M*a*r*sin(theta)²/Sigma, g_rr=Sigma/Delta, g_thetatheta=Sigma, g_phiphi=sin(theta)²*(r²+a²+2*M*a²*r*sin(theta)²/Sigma); symmetric g_phit=g_tphi; all other entries zero.

M and a=J/M are free scalar parameters (not arbitrary functions). Coordinate horizons and physical-domain assumptions are not automatically imposed. Setting a=0 reduces to Schwarzschild.

## Vaidya (loadmetric(vaidya))

Coordinates: (v,r,theta,phi), advanced/ingoing Eddington-Finkelstein.

ds²=-(1-2*M(v)/r)dv²+2dvdr+r²*(dtheta²+sin(theta)²*dphi²).

Free function: M(v). Nonzero offdiagonal g_vr=g_rv=+1; g_rr=0. This is NOT the retarded outgoing convention nor the generalized Vaidya M(v,r).

## Tests and limits

All six are accessible in Popular metrics, listmetrics(), and loadmetric(name); fieldcomponents(g) should show a real 4x4 matrix. Switching between different coordinate charts requires restart() or a new worksheet. Preset names are protected against custom metrics overwrites. Full generic Szekeres and Kerr curvature can be computationally expensive; metric loading tests are distinct from proving a full field equation with arbitrary free functions.
