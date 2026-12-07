/* Tensoria 0.51 development — conservative scalar algebra improvements.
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
  const [i,f='']=a.value.split('.');return new Map([['',q(BigInt((i||'0')+f),10n**BigInt(f.length))]]);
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
class Algebra051 extends Parent{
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
   const input=(n==='simplify'||n==='fullsimplify'||n==='trigsimp')?rewriteAssumptions(ast.args[0],this.symbolAssumptions):ast.args[0];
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
     let out;try{out=factorRecognized(polynomial(e));}catch{}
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
