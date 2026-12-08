"""Independent SymPy mathematical oracles for Tensoria's Cartan backend.
This file does not import Tensoria. It verifies index/sign conventions only.
Run locally: python3 -m pip install sympy; python3 development/geometry-v0.51h-cartan/oracle-cartan-051h.py
"""
import sympy as s

def cartan(E, eta, coords):
    n=len(coords)
    F=E.inv()
    H=eta.inv()
    def C(a,b,c):
        return s.trigsimp(s.simplify(-sum(
            F[mu,b]*F[nu,c]*(s.diff(E[a,nu],coords[mu])-s.diff(E[a,mu],coords[nu]))
            for mu in range(n) for nu in range(n))))
    def clow(a,b,c):
        return s.simplify(sum(eta[a,e]*C(e,b,c) for e in range(n)))
    def gamma(a,b,c):
        return s.simplify(sum(H[a,e]*(clow(c,e,b)+clow(b,e,c)-clow(e,b,c))/2 for e in range(n)))
    def fd(c,expr):
        return sum(F[mu,c]*s.diff(expr,coords[mu]) for mu in range(n))
    def R(a,b,c,d):
        return s.trigsimp(s.simplify(
            fd(c,gamma(a,b,d))-fd(d,gamma(a,b,c))+
            sum(gamma(a,e,c)*gamma(e,b,d)-gamma(a,e,d)*gamma(e,b,c)
                -C(e,c,d)*gamma(a,b,e) for e in range(n))))
    def Ric(a,b):
        return s.simplify(sum(R(c,a,c,b) for c in range(n)))
    scalar=s.simplify(sum(H[a,b]*Ric(a,b) for a in range(n) for b in range(n)))
    return scalar,C,gamma,Ric

r,phi=s.symbols('r phi',positive=True)
scalar,C,G,Ric=cartan(s.diag(1,r),s.eye(2),[r,phi])
assert scalar==0
assert s.simplify(C(1,0,1)+1/r)==0
assert s.simplify(G(0,1,1)+1/r)==0
assert s.simplify(G(1,0,1)-1/r)==0
print('PASS: polar plane, R=0; C and gamma signs correct')

theta,phi=s.symbols('theta phi',real=True,positive=True)
scalar,C,G,Ric=cartan(s.diag(1,s.sin(theta)),s.eye(2),[theta,phi])
assert s.simplify(scalar-2)==0
assert s.simplify(G(0,1,1)+s.cot(theta))==0
print('PASS: unit sphere R=2')

t,x=s.symbols('t x',real=True)
scalar,C,G,Ric=cartan(s.Matrix([[1,t],[0,2]]),s.eye(2),[t,x])
assert scalar==-s.Rational(1,2)
assert Ric(0,0)==-s.Rational(1,4)
assert Ric(1,1)==-s.Rational(1,4)
print('PASS: curved non-diagonal 2D metric, R=-1/2')

scalar,C,G,Ric=cartan(s.eye(2),s.Matrix([[0,-1],[-1,0]]),[t,x])
assert scalar==0
print('PASS: real null frame, R=0')

print('PASS: all independent Cartan convention tests')
