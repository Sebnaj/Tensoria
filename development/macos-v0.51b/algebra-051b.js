/* Tensoria 0.51b development — conservative scalar algebra improvements.
 * Additive layer; does not alter the tensor geometry routines or SymEngine WASM.
 * Correctness: preserve original denominator restrictions; verify proposed
 * polynomial transformations against the exact backend before adopting them.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel, parse=root.parseTensor;
const normCaches=new WeakMap();
const MAX_SOURCE=4000, MAX_POLY_TERMS=120, MAX_DEGREE=16, MAX_POWER=12;
const abs=x=>x<0n?-x:x;
function gcd(a,b){a=abs(a);b=abs(b);while(b){const t=a%b;a=b;b=t;}return a||1n;}
function q(n,d=1n){if(!d)throw Error('Zero rational denominator');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return [n/g,d/g];}
const qadd=([a,b],[c,d])=>q(a*d+c*b,b*d), qneg=([a,b])=>[-a,b], qmul=([a,b],[c,d])=>q(a*c,b*d);
const qdiv=([a,b],[c,d])=>q(a*d,b*c), qeq=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const qzero=a=>!a[0], qone=a=>qeq(a,[1n,1n]), qtext=a=>a[1]===1n?a[0].toString():'('+a[0]+'/'+a[1]+')';
function squareBigInt(v){if(v<0n)return null;if(v<2n)return v;let a=v,b=(a+1n)/2n;while(b<a){a=b;b=(a+v/a)/2n;}return a*a===v?a:null;}
function sqQ(v){if(v[0]<0n)return null;const n=squareBigInt(v[0]),d=squareBigInt(v[1]);return n===null||d===null?null:q(n,d);}
function kmon(m){return Object.entries(m).filter(([,x])=>x).sort(([a],[b])=>a.localeCompare(b)).map(([s,n])=>s+'^'+n).join('|');}
function fromKey(key){const o=Object.create(null);if(key)for(const p of key.split('|')){const i=p.lastIndexOf('^');o[p.slice(0,i)]=Number(p.slice(i+1));}return o;}
const constant=(n=1n)=>new Map(n?[['',q(n)]]:[]);
const atomP=s=>new Map([[kmon({[s]:1}),q(1n)]]);
function put(p,m,v){if(qzero(v))return;const id=kmon(m),out=qadd(p.get(id)||q(0n),v);if(qzero(out))p.delete(id);else p.set(id,out);if(p.size>MAX_POLY_TERMS)throw Error('Polynomial simplification work limit');}
function plus(a,b,sign=1){const p=new Map(a);for(const [key,val] of b)put(p,fromKey(key),sign===1?val:qneg(val));return p;}
function times(a,b){if(a.size*b.size>MAX_POLY_TERMS*2)throw Error('Polynomial multiplication work limit');const p=new Map();for(const [ka,va] of a)for(const [kb,vb] of b){const ex=fromKey(ka);for(const [atom,n] of Object.entries(fromKey(kb)))ex[atom]=(ex[atom]||0)+n;if(Object.values(ex).some(n=>n>MAX_DEGREE))throw Error('Polynomial degree limit');put(p,ex,qmul(va,vb));}return p;}
function pow(a,n){let b=constant(),v=a;while(n){if(n&1)b=times(b,v);n=Math.floor(n/2);if(n)v=times(v,v);}return b;}
const divideConst=(a,c)=>new Map([...a].map(([k,v])=>[k,qdiv(v,c)]));
function polynomial(expr){const ast=typeof expr==='string'?parse(expr):expr;function go(a){
 if(a.kind==='number'){
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(a.value)||a.value.length>22)throw Error('Only bounded exact decimals');
  const [i,f='']=a.value.split('.'),v=q(BigInt((i||'0')+f),10n**BigInt(f.length));return qzero(v)?new Map():new Map([['',v]]);
 }
 if(a.kind==='name'||a.kind==='call')return atomP(a.kind==='name'?a.value:render(a));
 if(a.kind==='unary')return a.op==='-'?times(constant(-1n),go(a.a)):go(a.a);
 if(a.kind==='binary'){
  if(a.op==='+')return plus(go(a.a),go(a.b));if(a.op==='-')return plus(go(a.a),go(a.b),-1);
  if(a.op==='*')return times(go(a.a),go(a.b));
  if(a.op==='/'){const d=go(a.b);if(d.size!==1||!d.has(''))throw Error('Polynomial denominator depends on symbols');return divideConst(go(a.a),d.get(''));}
  if(a.op==='^'&&a.b.kind==='number'&&/^\d+$/.test(a.b.value)){const n=Number(a.b.value);if(n>MAX_POWER)throw Error('Polynomial power limit');return pow(go(a.a),n);}
 }
 throw Error('Not a bounded polynomial');}
 return go(ast);
}
function render(a){if(a.kind==='number'||a.kind==='name')return a.value;if(a.kind==='call')return a.name+'('+a.args.map(render).join(',')+')';if(a.kind==='unary')return a.op+'('+render(a.a)+')';if(a.kind==='binary')return '('+render(a.a)+')'+a.op+'('+render(a.b)+')';throw Error('Unsupported algebra expression');}
function monText(m){return Object.entries(m).sort(([a],[b])=>a.localeCompare(b)).map(([s,n])=>n===1?s:'('+s+')^'+n).join('*')||'1';}
function toText(p){if(!p.size)return '0';const terms=[];for(const [k,c] of [...p].sort(([ka],[kb])=>ka.localeCompare(kb))){const mono=monText(fromKey(k));terms.push(k? qone(c)?mono:qeq(c,[-1n,1n])?'-('+mono+')':'('+qtext(c)+')*('+mono+')':qtext(c));}return terms.join('+').replace(/\+\-\(/g,'-(').replace(/\+\-/g,'-');}
function squareTerm(k,v){const sv=sqQ(v),m=fromKey(k);if(!sv||Object.values(m).some(n=>n%2))return null;return {coeff:sv,mono:Object.fromEntries(Object.entries(m).map(([x,n])=>[x,n/2]))};}
function mulMono(a,b){const m={...a};for(const [v,n] of Object.entries(b))m[v]=(m[v]||0)+n;return m;}
function sqText(t){const mon=monText(t.mono);return qone(t.coeff)?mon:mon==='1'?qtext(t.coeff):'('+qtext(t.coeff)+')*('+mon+')';}
function factorRecognized(poly){const entries=[...poly];
 if(entries.length===2){for(const sign of [1,-1]){const a=entries.find(([,v])=>v[0]>0n),b=entries.find(([,v])=>v[0]<0n);if(!a||!b)break;const A=squareTerm(a[0],a[1]),B=squareTerm(b[0],qneg(b[1]));if(A&&B){const x=sqText(A),y=sqText(B);return '(('+x+')-('+y+'))*(('+x+')+('+y+'))';}}}
 if(entries.length===3){for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
  const A=squareTerm(...entries[i]),B=squareTerm(...entries[j]);if(!A||!B)continue;
  const third=entries[3-i-j],crossKey=kmon(mulMono(A.mono,B.mono));
  if(third[0]!==crossKey)continue;
  const double=qmul([2n,1n],qmul(A.coeff,B.coeff));
  if(!qeq(third[1],double)&&!qeq(third[1],qneg(double)))continue;
  const sign=qeq(third[1],double)?'+':'-',x=sqText(A),y=sqText(B);
  return '(('+x+')'+sign+'('+y+'))^2';
 }}
 return null;
}
function termCompare(a,b){const x=fromKey(a),y=fromKey(b),da=Object.values(x).reduce((p,n)=>p+n,0),db=Object.values(y).reduce((p,n)=>p+n,0);if(da!==db)return da-db;const names=[...new Set([...Object.keys(x),...Object.keys(y)])].sort();for(const s of names)if((x[s]||0)!==(y[s]||0))return (x[s]||0)-(y[s]||0);return 0;}
const leading=p=>[...p.keys()].sort((a,b)=>-termCompare(a,b))[0];
function quotient(A,B){if(!A.size||!B.size)return null;let a=new Map(A),out=new Map();const bkey=leading(B),bm=fromKey(bkey),bc=B.get(bkey);for(let steps=0;a.size&&steps<300;steps++){
 const ak=leading(a),am=fromKey(ak),m={};for(const s of new Set([...Object.keys(am),...Object.keys(bm)])){const n=(am[s]||0)-(bm[s]||0);if(n<0)return null;if(n)m[s]=n;}
 const t=new Map([[kmon(m),qdiv(a.get(ak),bc)]]);out=plus(out,t);a=plus(a,times(t,B),-1);
 }return a.size?null:out;
}
function rawFraction(ast){
 function walk(a){if(a.kind==='binary'){
  if(a.op==='^'&&a.b.kind==='number'&&/^\d+$/.test(a.b.value)&&+a.b.value<=MAX_POWER){const f=walk(a.a),n=+a.b.value;return {n:'('+f.n+')^'+n,d:'('+f.d+')^'+n};}
  if(a.op==='^'&&a.b.kind==='unary'&&a.b.op==='-'&&a.b.a.kind==='number'&&/^\d+$/.test(a.b.a.value)&&+a.b.a.value<=MAX_POWER){const f=walk(a.a),n=+a.b.a.value;return {n:'('+f.d+')^'+n,d:'('+f.n+')^'+n};}
  const x=walk(a.a),y=walk(a.b);
  if(a.op==='*')return {n:'('+x.n+')*('+y.n+')',d:'('+x.d+')*('+y.d+')'};
  if(a.op==='/')return {n:'('+x.n+')*('+y.d+')',d:'('+x.d+')*('+y.n+')'};
  if(a.op==='+'||a.op==='-'){
   if(x.d==='1'&&y.d==='1')return {n:'('+x.n+')'+a.op+'('+y.n+')',d:'1'};
   if(x.d===y.d)return {n:'('+x.n+')'+a.op+'('+y.n+')',d:x.d};
   return {n:'('+x.n+')*('+y.d+')'+a.op+'('+y.n+')*('+x.d+')',d:'('+x.d+')*('+y.d+')'};
  }
 }
 if(a.kind==='unary'&&a.op==='-'){const v=walk(a.a);return {n:'-('+v.n+')',d:v.d};}
 return {n:render(a),d:'1'};
 }
 return walk(ast);
}
function reducePolyFraction(raw,forceCombine=false){const n=polynomial(raw.n),d=polynomial(raw.d);if(!d.size)throw Error('Zero denominator');
 if(!n.size)return '0';
 let N=n,D=d;
 const nq=quotient(N,D);if(nq)return toText(nq);
 const dq=quotient(D,N);if(dq)return '1/('+toText(dq)+')';
 // Reduction by a recognizable algebraic factor, without guessing roots.
 const foundGcd=reduceGcdFactors(N,D);if(foundGcd){N=foundGcd.n;D=foundGcd.d;}
 const candidates=[N,D].flatMap(p=>{
  const factored=factorRecognized(p);if(!factored)return [];
  const ast=parse(factored),out=[];
  const unpack=a=>a.kind==='binary'&&a.op==='*'?[...unpack(a.a),...unpack(a.b)]:[a];
  for(const t of unpack(ast)){try{out.push(polynomial(t));}catch{}}
  return out;
 });
 for(const f of candidates){const a=quotient(N,f),b=quotient(D,f);if(a&&b){N=a;D=b;}}
 if(toText(N)===toText(n)&&toText(D)===toText(d)&&!forceCombine)return null;
 return '('+toText(N)+')/('+toText(D)+')';
}

// 0.51b: bounded fraction-free multivariate polynomial GCD over Q[variables].
// Treat symbolic function calls as independent atoms. All discovered factors
// must divide BOTH original polynomials exactly before being accepted.
const isUnit=p=>p.size===1&&p.has('')&&!qzero(p.get(''));
const polVars=p=>[...new Set([...p.keys()].flatMap(k=>Object.keys(fromKey(k))))].sort();
const degree=(p,v)=>Math.max(-1,...[...p.keys()].map(k=>fromKey(k)[v]||0));
function coefficient(p,v,n){const r=new Map();for(const [k,c] of p){const mon=fromKey(k);if((mon[v]||0)!==n)continue;delete mon[v];put(r,mon,c);}return r;}
function multiplyVar(p,v,n){if(n===0)return p;const r=new Map();for(const [k,c] of p){const m=fromKey(k);m[v]=(m[v]||0)+n;if(m[v]>MAX_DEGREE)throw Error('Polynomial degree limit');put(r,m,c);}return r;}
function coeffGcd(p,v,depth){const coeffs=[];for(let j=degree(p,v);j>=0;j--){const c=coefficient(p,v,j);if(c.size)coeffs.push(c);}
 if(!coeffs.length)return constant();let out=coeffs[0];for(let j=1;j<coeffs.length;j++){
  if(isUnit(out))return constant();const factor=gcdPolynomial(out,coeffs[j],depth+1);out=factor||constant();
 }return out;
}
function primitive(p,v,depth){if(!p.size)return p;if(depth>3)return p;
 const factor=coeffGcd(p,v,depth);if(isUnit(factor)||!factor.size)return p;
 return quotient(p,factor)||p;
}
function pseudoRemainder(A,B,v,depth){let r=A;const db=degree(B,v),lcB=coefficient(B,v,db);
 for(let steps=0;r.size&&degree(r,v)>=db&&steps<24;steps++){
  const dr=degree(r,v),lcR=coefficient(r,v,dr);
  r=plus(times(r,lcB),times(multiplyVar(B,v,dr-db),lcR),-1);
  if(r.size && steps%2===1)r=primitive(r,v,depth+1);
 }if(r.size&&degree(r,v)>=db)throw Error('Polynomial pseudo-division step limit');return r;
}
function pseudoGcd(A,B,v,depth){let a=primitive(A,v,depth),b=primitive(B,v,depth);
 if(degree(a,v)<degree(b,v))[a,b]=[b,a];
 for(let steps=0;b.size&&steps<18;steps++){
  const rem=pseudoRemainder(a,b,v,depth);
  a=b;b=primitive(rem,v,depth);
  if(!b.size)return a;
  if(degree(b,v)>=degree(a,v))return null;
 }return b.size?null:a;
}
function gcdPolynomial(A,B,depth=0){if(depth>3||!A.size||!B.size)return null;
 const direct=quotient(A,B);if(direct&&!isUnit(B))return B;
 const reverse=quotient(B,A);if(reverse&&!isUnit(A))return A;
 const v=[...new Set([...polVars(A),...polVars(B)])];
 if(v.length>4||A.size+B.size>160)return null;
 // Extract the common monomial, independently of the chosen leading variable.
 const minimum=p=>{const vars=polVars(p),out={};for(const key of vars){out[key]=Math.min(...[...p.keys()].map(k=>fromKey(k)[key]||0));}return out;};
 const am=minimum(A),bm=minimum(B),shared={};for(const name of v){const n=Math.min(am[name]||0,bm[name]||0);if(n)shared[name]=n;}
 if(Object.keys(shared).length){const factor=new Map([[kmon(shared),q(1n)]]);if(quotient(A,factor)&&quotient(B,factor))return factor;}
 for(const name of v){if(!degree(A,name)||!degree(B,name))continue;
  try{const candidate=pseudoGcd(A,B,name,depth);if(candidate&&!isUnit(candidate)&&quotient(A,candidate)&&quotient(B,candidate))return candidate;}catch{}
 }
 return null;
}
function reduceGcdFactors(A,B){let a=A,b=B,progress=false;
 for(let i=0;i<6;i++){let g;try{g=gcdPolynomial(a,b);}catch{break;}
  if(!g||isUnit(g))break;const n=quotient(a,g),d=quotient(b,g);if(!n||!d)break;
  a=n;b=d;progress=true;if(isUnit(a)||isUnit(b))break;
 }
 return progress?{n:a,d:b}:null;
}
function evaluateInVariable(p,v,value){let out=new Map();for(let n=degree(p,v);n>=0;n--)out=plus(times(out,value),coefficient(p,v,n));return out;}
function trialLinearFactors(P){let p=P,found=[],vars=polVars(P);if(P.size>64||vars.length>3)return null;
 for(let steps=0;steps<5;steps++){let matched=false;
  for(const v of vars){if(degree(p,v)<1||degree(p,v)>6)continue;
   const others=vars.filter(x=>x!==v),candidates=[new Map()];
   for(let n=1;n<=4;n++)for(const sign of [-1,1])candidates.push(constant(BigInt(sign*n)));
   for(const name of others){const mon=atomP(name);for(let n=1;n<=4;n++)for(const sign of [-1,1])candidates.push(times(mon,constant(BigInt(sign*n))));}
   if(others.length===2){for(const sign of [-1,1])candidates.push(plus(atomP(others[0]),atomP(others[1]),sign));}
   for(const root of candidates){try{
    if(evaluateInVariable(p,v,root).size)continue;
    const linear=plus(atomP(v),root,-1),remaining=quotient(p,linear);
    if(remaining){found.push(toText(linear));p=remaining;matched=true;break;}
   }catch{}}
   if(matched)break;
  }
  if(!matched)break;
 }
 if(!found.length)return null;
 if(!isUnit(p))found.push(toText(p));else if(!qone(p.get('')))found.unshift(toText(p));
 return found.map(x=>'('+x+')').join('*');
}
// Partial fractions for rational functions over Q[x], with distinct rational poles.
function univariateQ(p,v){const out=new Map();for(const [key,c] of p){const m=fromKey(key);if(Object.keys(m).some(name=>name!==v))throw Error('apart() currently supports rational coefficients in the selected variable only.');const n=m[v]||0;out.set(n,qadd(out.get(n)||q(0n),c));}for(const [n,c]of out)if(qzero(c))out.delete(n);return out;}
const univDegree=p=>Math.max(-1,...p.keys());
function univEval(p,r){let out=q(0n);for(let n=univDegree(p);n>=0;n--)out=qadd(qmul(out,r),p.get(n)||q(0n));return out;}
function univDivide(A,B){const a=new Map(A),out=new Map(),deg=univDegree(B);if(deg<0)throw Error('Zero divisor');let steps=0;
 while(univDegree(a)>=deg){if(++steps>18)throw Error('Partial fraction degree limit');const n=univDegree(a)-deg,c=qdiv(a.get(univDegree(a)),B.get(deg));out.set(n,c);
 for(const [j,b]of B){const x=j+n,v=qadd(a.get(x)||q(0n),qneg(qmul(c,b)));if(qzero(v))a.delete(x);else a.set(x,v);}}
 return {q:out,r:a};}
function apartRational(ast,variable){const raw=rawFraction(ast),N=univariateQ(polynomial(raw.n),variable),D=univariateQ(polynomial(raw.d),variable);
 const d=univDegree(D);if(d<1||d>6)throw Error('apart() supports denominators of degree 1–6 in the selected variable.');
 const div=univDivide(N,D);let remaining=new Map(D),roots=[];
 // Bounded rational root search, exact rational arithmetic. Repeated poles are rejected.
 const tested=new Set();for(let i=-24;i<=24;i++)for(let j=1;j<=12;j++){
  const r=q(BigInt(i),BigInt(j)),key=qtext(r);if(tested.has(key))continue;tested.add(key);
  while(univDegree(remaining)>0&&qzero(univEval(remaining,r))){
   if(roots.some(x=>qeq(x,r)))throw Error('apart() does not yet support repeated poles.');
   roots.push(r);remaining=univDivide(remaining,new Map([[1,q(1n)],[0,qneg(r)]] )).q;
  }
 }
 if(univDegree(remaining)>0||roots.length!==d)throw Error('apart() requires distinct rational roots within the supported range.');
 const deriv=new Map([...D].filter(([n])=>n>0).map(([n,c])=>[n-1,qmul(c,q(BigInt(n)))]));
 const components=roots.map(r=>{const residue=qdiv(univEval(div.r,r),univEval(deriv,r));return qzero(residue)?null:'('+qtext(residue)+')/('+variable+'-('+qtext(r)+'))';}).filter(Boolean);
 const polynomialPart=[...div.q].sort(([a],[b])=>b-a).map(([n,c])=>n===0?qtext(c):'('+qtext(c)+')*('+variable+')'+(n===1?'':'^'+n)).join('+');
 return [polynomialPart,...components].filter(Boolean).join('+')||'0';
}
function rewriteAST(expr,lhs,rhs){const l=render(lhs),replacement=render(rhs);let changes=0;
 function visit(a){if(changes>=64)return a;
  if(render(a)===l){changes++;return rhs;}
  if(a.kind==='binary'&&a.op==='^'&&lhs.kind==='binary'&&lhs.op==='^'&&
     a.a.kind==='name'&&lhs.a.kind==='name'&&a.a.value===lhs.a.value&&
     a.b.kind==='number'&&lhs.b.kind==='number'&&/^\d+$/.test(a.b.value)&&/^\d+$/.test(lhs.b.value)){
    const power=Number(a.b.value),base=Number(lhs.b.value);
    if(base>0&&power>=base&&power<=128){const times=Math.floor(power/base),rem=power%base;changes++;
      return parse((rem?'('+render(a.a)+')^'+rem+'*':'')+'('+replacement+')^'+times);
    }
  }
  if(a.kind==='binary')return {...a,a:visit(a.a),b:visit(a.b)};
  if(a.kind==='unary')return {...a,a:visit(a.a)};
  if(a.kind==='call')return {...a,args:a.args.map(visit)};
  return a;
 }
 return {value:render(visit(expr)),changes};
}

function rewriteAssumptions(ast,assumptions){let changed=false;function go(a){
 if(!a||typeof a!=='object')return a;
 if(a.kind==='binary')return {...a,a:go(a.a),b:go(a.b)};
 if(a.kind==='unary')return {...a,a:go(a.a)};
 if(a.kind==='call'){
  const args=a.args.map(go),x=args[0];
  if(args.length===1&&x?.kind==='name'&&a.name==='abs'){
   const k=assumptions?.get(x.value);
   if(k==='positive'||k==='negative'){changed=true;return k==='positive'?x:{kind:'unary',op:'-',a:x};}
  }
  if(args.length===1&&a.name==='sqrt'&&x?.kind==='binary'&&x.op==='^'&&x.a.kind==='name'&&x.b.kind==='number'&&x.b.value==='2'){
   const k=assumptions?.get(x.a.value);
   if(k==='positive'||k==='negative'){changed=true;return k==='positive'?x.a:{kind:'unary',op:'-',a:x.a};}
  }
  return {...a,args};
 }
 return a;
 }const newAst=go(ast);return changed?newAst:ast;}

function commonSubexpressions(ast){
 const occurrences=new Map();
 function walk(a){if(!a||typeof a!=='object')return;const repr=render(a);
  if(repr.length>=5&&repr.length<350&&(a.kind==='binary'||a.kind==='call'))occurrences.set(repr,(occurrences.get(repr)||0)+1);
  if(a.a)walk(a.a);if(a.b)walk(a.b);for(const arg of a.args||[])walk(arg);
 }
 walk(ast);
 const choices=[...occurrences].filter(([,n])=>n>1).sort((a,b)=>(b[1]-1)*b[0].length-(a[1]-1)*a[0].length);
 if(!choices.length)return null;
 const [source]=choices[0],temporary='CSE1';let matches=0;
 function rep(a){if(render(a)===source){matches++;return temporary;}
  if(a.kind==='binary')return '('+rep(a.a)+')'+a.op+'('+rep(a.b)+')';
  if(a.kind==='unary')return a.op+'('+rep(a.a)+')';
  if(a.kind==='call')return a.name+'('+a.args.map(rep).join(',')+')';
  return render(a);
 }
 const result=rep(ast);return matches>1?[temporary+' := '+source,'expression := '+result]:null;
}

function realSqrtRewrite(ast,facts){
 function go(a){if(!a||typeof a!=='object')return a;
  if(a.kind==='binary')return {...a,a:go(a.a),b:go(a.b)};
  if(a.kind==='unary')return {...a,a:go(a.a)};
  if(a.kind==='call'){
   const args=a.args.map(go),x=args[0];
   if(a.name==='sqrt'&&args.length===1&&x?.kind==='binary'&&x.op==='^'&&x.a?.kind==='name'&&x.b?.kind==='number'&&x.b.value==='2'){
    const known=facts.get(x.a.value)||new Set();
    if(known.has('positive'))return x.a;
    if(known.has('negative'))return {kind:'unary',op:'-',a:x.a};
    if(known.has('real'))return {kind:'call',name:'abs',args:[x.a]};
   }
   return {...a,args};
  }return a;
 }return go(ast);
}
class Algebra051 extends Parent{
 reset(){super.reset();this.symbolFacts=new Map();}
 _facts(){if(!(this.symbolFacts instanceof Map))this.symbolFacts=new Map();
  for(const [symbol,kind] of this.symbolAssumptions||[])if(!this.symbolFacts.has(symbol))this.symbolFacts.set(symbol,new Set([kind]));
  return this.symbolFacts;
 }
 norm(e){const source=String(e);if(source.length>1500)return super.norm(source);let cache=normCaches.get(this);if(!cache){cache=new Map();normCaches.set(this,cache);}if(cache.has(source)){const val=cache.get(source);cache.delete(source);cache.set(source,val);return val;}const result=super.norm(source);if(result.length<6000){cache.set(source,result);if(cache.size>384)cache.delete(cache.keys().next().value);}return result;}
 _algebra051Verified(candidate,original){if(typeof candidate!=='string'||candidate.length>MAX_SOURCE||candidate===original)return false;try{const residual='('+candidate+')-('+original+')';return this.norm(residual)==='0'||this.rational(residual)==='0';}catch{return false;}}
 _algebra051Better(a,combine=false){if(a?.kind==='call'&&a.args?.length===1&&a.args[0].kind==='name'&&this.env.has(a.args[0].value))return null;
  const input=render(a);if(input.length>MAX_SOURCE)return null;
  let raw;try{raw=rawFraction(a);}catch{return null;}
  if(raw.n.length>MAX_SOURCE||raw.d.length>MAX_SOURCE)return null;
  try{return reducePolyFraction(raw,combine);}catch{return null;}
 }
 eval(ast){if(ast?.kind==='call'){
  const n=ast.name,one=ast.args.length===1;
  if(n==='assume'){
   if(ast.args.length!==2||ast.args.some(a=>a.kind!=='name')||!['positive','negative','nonzero','real'].includes(ast.args[1].value))
    throw Error('Use assume(symbol,positive|negative|real|nonzero).');
   const symbol=ast.args[0].value,kind=ast.args[1].value;
   if(/^TW/.test(symbol)||['pi','Pi','E'].includes(symbol)||this.env.has(symbol))throw Error('assume requires an unassigned symbol.');
   const facts=this._facts(),known=new Set(facts.get(symbol)||[]);
   if((kind==='positive'&&known.has('negative'))||(kind==='negative'&&known.has('positive')))
    throw Error('Conflicting assumptions for '+symbol+'.');
   known.add(kind);
   if(kind==='positive'||kind==='negative'){known.add('real');known.add('nonzero');}
   facts.set(symbol,known);
   this.symbolAssumptions.set(symbol,known.has('positive')?'positive':known.has('negative')?'negative':known.has('real')?'real':'nonzero');
   return symbol+' is '+[...known].sort().join(', ');
  }
  if(n==='assumptions'){if(ast.args.length)throw Error('Use assumptions().');return [...this._facts()].map(([symbol,kinds])=>symbol+' is '+[...kinds].sort().join(', '));}
  if(n==='clearassumptions'){this._facts().clear();return super.eval(ast);}

  if(n==='horner'){
    if(ast.args.length!==2||ast.args[1].kind!=='name')throw Error('Use horner(polynomial,variable).');
    const target=ast.args[1].value;
    this.guardExpansionAST(ast.args[0]);
    const value=this.eval(ast.args[0]);
    return this.mapValue(value,expression=>{
      const coeff=this.coefficients(expression,target),degrees=[...coeff.keys()];
      if(!degrees.length)return '0';
      const degree=Math.max(...degrees);if(degree>64)throw Error('Horner degree exceeds limit 64.');
      let candidate=coeff.get(degree)||'0';
      for(let j=degree-1;j>=0;j--)candidate='('+candidate+')*('+target+')+('+(coeff.get(j)||'0')+')';
      if(!this._algebra051Verified(candidate,expression)&&candidate!==expression)throw Error('Could not verify Horner representation.');
      return candidate;
    });
  }
  if(n==='cse'){
   if(ast.args.length!==1)throw Error('Use cse(expression).');
   this.guardExpansionAST(ast.args[0]);
   const analysis=commonSubexpressions(ast.args[0]);
   if(!analysis)return ['No repeated nontrivial subexpressions found.'];
   // Structural, display-only: does not introduce bindings into the worksheet.
   return analysis;
  }
  if(n==='apart'){
   if(ast.args.length!==2||ast.args[1].kind!=='name')throw Error('Use apart(rational_expression,variable).');
   this.trackDenominators(ast.args[0]);this.guardExpansionAST(ast.args[0]);
   const original=this.scalar(this.eval(ast.args[0])),candidate=apartRational(ast.args[0],ast.args[1].value);
   if(!this._algebra051Verified(candidate,original)&&candidate!==original)throw Error('Partial fraction decomposition could not be verified.');
   return candidate;
  }
  if(n==='rewrite'||n==='subs_equiv'){
   if(ast.args.length!==2)throw Error(n==='rewrite'?'Use rewrite(expression,lhs=rhs).':'Use subs_equiv(lhs=rhs,expression).');
   const expression=n==='rewrite'?ast.args[0]:ast.args[1],rule=n==='rewrite'?ast.args[1]:ast.args[0];
   if(rule.kind!=='binary'||rule.op!=='=')throw Error('Rewriting requires a single equation lhs=rhs.');
   const lhs=rule.a,rhs=rule.b;
   this.trackDenominators(expression);this.trackDenominators(lhs);this.trackDenominators(rhs);
   const original=this.scalar(this.eval(expression)),changed=rewriteAST(expression,lhs,rhs);
   if(!changed.changes)return original;
   if(changed.value.length>MAX_SOURCE)throw Error('Rewritten expression exceeds limit.');
   let provable=false;
   try{
    const residual=polynomial('('+original+')-('+changed.value+')');
    const relation=polynomial('('+render(lhs)+')-('+render(rhs)+')');
    provable=!residual.size||relation.size&&quotient(residual,relation)!==null;
   }catch{}
   if(!provable)throw Error('Cannot verify rewrite algebraically under the supplied rule; no change made.');
   return changed.value;
  }
  if(n==='algebracheck'&&ast.args.length===2){
    const baseline=super.eval(ast);
    if(typeof baseline==='string'&&baseline.startsWith('Unresolved algebraic comparison:')){
      const left=this.scalar(this.eval(ast.args[0])),right=this.scalar(this.eval(ast.args[1]));
      if(left.length+right.length<MAX_SOURCE)try{
        const candidate=this.trigRewrite('('+left+')-('+right+')');
        if(this.rational(candidate)==='0')return 'Verified algebraic identity on the common domain of definition (denominators nonzero).';
      }catch{}
    }
    return baseline;
  }
  if(one&&['simplify','normal','cancel','factor','trigsimp','fullsimplify','together'].includes(n)){
   // Track restrictions from the ORIGINAL expression before all automatic
   // evaluation/expansion. Conditions survive through subs() and saved output.
   this.trackDenominators(ast.args[0]);
   this.guardExpansionAST(ast.args[0]);
   const input=(n==='simplify'||n==='fullsimplify'||n==='trigsimp')?rewriteAssumptions(realSqrtRewrite(ast.args[0],this._facts()),this.symbolAssumptions):ast.args[0];
   if(n==='together'||n==='fullsimplify'){
    const original=this.eval(input),raw=this._algebra051Better(input,n==='together');
    const baseline=n==='fullsimplify'?this.betterSimplify(this.scalar(original),true):this.scalar(original);
    if(raw&&(n==='together'||raw.length<baseline.length-1)&&this._algebra051Verified(raw,this.scalar(original)))return raw;
    return baseline;
   }
   if(n==='factor'){
    const value=this.eval(input);
    return this.mapValue(value,e=>{
     if(e.length>MAX_SOURCE)return this.betterFactor(e);
     let out;try{const p=polynomial(e);out=factorRecognized(p)||trialLinearFactors(p);}catch{}
     return out&&this._algebra051Verified(out,e)?out:this.betterFactor(e);
    });
   }
   // Preserve original domain conditions even for "none" simplification.
   const base=super.eval({...ast,args:[input]});
   if(!['normal','cancel','simplify'].includes(n)||this.simplificationLevel==='none'&&n==='simplify')return base;
   const raw=this._algebra051Better(input);
   if(typeof base==='string'&&raw&&raw.length<base.length-1&&this._algebra051Verified(raw,base))return raw;
   return base;
  }
 }
 return super.eval(ast);
 }
}
root.TensorKernel=Algebra051;
})(globalThis);
