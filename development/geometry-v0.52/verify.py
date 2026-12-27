"""Independent direct Christoffel calculation in the rational chart."""
import json
from sympy import QQ, sympify
from sympy.polys.fields import field
from functools import cache
F,r,x,a,M=field('r,x,a,M',QQ)
S=r*r+a*a*x*x;D=r*r-2*M*r+a*a;u=1-x*x
z=F.zero;I=range(4)
g=[[z]*4 for _ in I]
g[0][0]=2*M*r/S-1;g[0][3]=g[3][0]=-2*M*a*r*u/S;g[1][1]=S/D;g[2][2]=S/u;g[3][3]=u*(r*r+a*a+2*M*r*a*a*u/S)
h=[[z]*4 for _ in I]
det=-D*u
h[0][0]=g[3][3]/det;h[3][3]=g[0][0]/det;h[0][3]=h[3][0]=-g[0][3]/det
for i in (1,2):h[i][i]=1/g[i][i]
@cache
def diff(v,i):return v.diff((r,x)[i-1]) if v and i in (1,2) else z
@cache
def G(i,j,k):return sum(h[i][l]*(diff(g[l][k],j)+diff(g[l][j],k)-diff(g[j][k],l))/2 for l in I if h[i][l])
@cache
def R(i,j,k,l):return diff(G(i,l,j),k)-diff(G(i,k,j),l)+sum(G(i,k,m)*G(m,l,j)-G(i,l,m)*G(m,k,j) for m in I)
@cache
def read(s):return F.from_expr(sympify(s.replace('cos(theta)','x').replace('(-sin(theta))*','').replace('^','**')))
for i,j,k,l,d,b in json.load(open('data.json')):
 n=(i,j,k,l).count(2)
 assert read(b)==R(i,j,k,l)*u**(n//2-int(i==2)),(i,j,k,l)
 assert read(d)==sum(g[i][m]*R(m,j,k,l) for m in I)*u**(n//2)
print('512 OK')
