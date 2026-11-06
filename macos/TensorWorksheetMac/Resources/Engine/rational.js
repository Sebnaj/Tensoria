/* Sparse exact polynomial division for cancellation of known denominator factors.
   This is not a general multivariate factorization/GCD algorithm. */
(function(root){
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const Q=(n,d=1n)=>{if(!d)throw Error('Zero denominator.');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return [n/g,d/g];},add=(a,b)=>Q(a[0]*b[1]+b[0]*a[1],a[1]*b[1]),mul=(a,b)=>Q(a[0]*b[0],a[1]*b[1]),div=(a,b)=>Q(a[0]*b[1],a[1]*b[0]);
function polynomialDivide(k,n,d){
 const atoms=new Map(),atom=id=>{if(!atoms.has(id))atoms.set(id,atoms.size);return atoms.get(id);};
 const key=m=>JSON.stringify(Object.entries(m).filter(([,v])=>v).sort((a,b)=>+a[0]-b[0]));const mono=s=>Object.fromEntries(JSON.parse(s));
 const put=(p,m,c)=>{const id=key(m),v=add(p.get(id)||Q(0n),c);if(v[0])p.set(id,v);else p.delete(id);if(p.size>1500)throw Error('Polynomial work limit.');};
 const plus=(a,b,sign=1n)=>{const p=new Map(a);for(const [s,c] of b)put(p,mono(s),mul(c,Q(sign)));return p;};
 const times=(a,b)=>{const p=new Map();for(const [s,c] of a)for(const [t,e] of b){const m=mono(s);for(const [i,v] of Object.entries(mono(t)))m[i]=(m[i]||0)+v;put(p,m,mul(c,e));}return p;};
 const constant=c=>new Map(c[0]?[['[]',c]]:[]);
 const parse=a=>{if(a.kind==='number'&&/^\d+$/.test(a.value))return constant(Q(BigInt(a.value)));if(a.kind==='unary')return a.op==='-'?times(constant(Q(-1n)),parse(a.a)):parse(a.a);if(a.kind==='binary'){if(a.op==='+')return plus(parse(a.a),parse(a.b));if(a.op==='-')return plus(parse(a.a),parse(a.b),-1n);if(a.op==='*')return times(parse(a.a),parse(a.b));if(a.op==='/'){const q=parse(a.b);if(q.size===1&&q.has('[]'))return times(parse(a.a),constant(div(Q(1n),q.get('[]'))));throw Error('Not polynomial.');}if(a.op==='^'){const e=Number(k.norm(k.astString(a.b)));if(Number.isInteger(e)&&e>=0&&e<=32){let p=constant(Q(1n)),b=parse(a.a);for(let i=0;i<e;i++)p=times(p,b);return p;}}}if(a.kind!=='name'&&a.kind!=='call')throw Error('Not polynomial.');return new Map([[key({[atom(k.astString(a))]:1}),Q(1n)]]);};
 let A=parse(root.parseTensor(n)),B=parse(root.parseTensor(d));if(!B.size)throw Error('Zero denominator.');
 const compare=(s,t)=>{const a=mono(s),b=mono(t),deg=x=>Object.values(x).reduce((x,y)=>x+y,0);if(deg(a)!==deg(b))return deg(a)-deg(b);for(let i=0;i<atoms.size;i++)if((a[i]||0)!==(b[i]||0))return (a[i]||0)-(b[i]||0);return 0;};
 const lead=p=>[...p.keys()].sort((a,b)=>-compare(a,b))[0],bLead=lead(B),bm=mono(bLead),out=new Map();let steps=0;
 while(A.size){if(++steps>2000)return null;const aLead=lead(A),am=mono(aLead),qm={};for(const i of new Set([...Object.keys(am),...Object.keys(bm)])){const p=(am[i]||0)-(bm[i]||0);if(p<0)return null;if(p)qm[i]=p;}const c=div(A.get(aLead),B.get(bLead));put(out,qm,c);A=plus(A,times(new Map([[key(qm),c]]),B),-1n);}
 const names=[...atoms.keys()];return [...out].map(([s,[a,b]])=>'('+a.toString()+(b===1n?'':'/'+b.toString())+')'+Object.entries(mono(s)).map(([i,p])=>'*('+names[+i]+')'+(p===1?'':'^'+p)).join('')).join('+')||'0';
}
root.reduceRational=function(k,expr){const parse=root.parseTensor,N=s=>k.norm(s),num=a=>Number(N(k.astString(a)));
 const trig=a=>{if(a.kind==='binary'&&a.op==='^'&&a.a.kind==='call'&&a.a.name==='sin'){const p=num(a.b);if(Number.isInteger(p)&&p!==0&&p%2===0&&Math.abs(p)<=20)return parse('(1-cos('+k.astString(a.a.args[0])+')^2)^('+p/2+')');}if(a.kind==='binary')return {...a,a:trig(a.a),b:trig(a.b)};if(a.kind==='unary')return {...a,a:trig(a.a)};return a;};
 const cancel=(n,f)=>{n=N(k.astString(trig(parse(N(n)))));for(const [b,p] of [...f]){const a=parse(b);if(p>=2&&a.kind==='call'&&a.name==='sin'){const base=N('1-cos('+k.astString(a.args[0])+')^2');f.set(base,(f.get(base)||0)+Math.floor(p/2));if(p%2)f.set(b,1);else f.delete(b);}}if(n==='0')return {n:'0',f:new Map()};for(const [b,p] of [...f]){for(let i=0;i<p;i++){let q;try{q=polynomialDivide(k,n,b);}catch{q=null;}if(q===null)break;n=N(q);const left=f.get(b)-1;if(left)f.set(b,left);else f.delete(b);}}return {n,f};};
 const merge=(a,b)=>{const r=new Map(a);for(const [x,p] of b)r.set(x,(r.get(x)||0)+p);return r;};
 const expression=f=>[...f].map(([b,p])=>'('+b+')'+(p===1?'':'^'+p)).join('*')||'1';
 const factors=a=>{if(a.kind==='binary'&&a.op==='*')return merge(factors(a.a),factors(a.b));if(a.kind==='binary'&&a.op==='^'){const p=num(a.b);if(Number.isInteger(p)&&p>0&&p<=20)return new Map([...factors(a.a)].map(([b,e])=>[b,e*p]));}const b=N(k.astString(a));return b==='1'?new Map():new Map([[b,1]]);};
 const fraction=a=>{if(a.kind==='unary'){const v=fraction(a.a);return {...v,n:N(a.op+'('+v.n+')')};}if(a.kind==='binary'){if(a.op==='^'){const p=num(a.b);if(Number.isInteger(p)&&Math.abs(p)<=20){const v=fraction(a.a);if(p>=0)return cancel('('+v.n+')^'+p,new Map([...v.f].map(([b,e])=>[b,e*p]).filter(([,e])=>e)));const f=new Map([...factors(parse(v.n))].map(([b,e])=>[b,e*-p]));return cancel('('+expression(v.f)+')^'+(-p),f);}}
 if(['+','-','*','/'].includes(a.op)){const x=fraction(a.a),y=fraction(a.b);if(a.op==='*')return cancel('('+x.n+')*('+y.n+')',merge(x.f,y.f));if(a.op==='/')return cancel('('+x.n+')*('+expression(y.f)+')',merge(x.f,factors(parse(y.n))));const common=new Map(x.f);for(const [b,p] of y.f)common.set(b,Math.max(p,common.get(b)||0));const missing=f=>new Map([...common].map(([b,p])=>[b,p-(f.get(b)||0)]).filter(([,p])=>p));return cancel('('+x.n+')*('+expression(missing(x.f))+')'+a.op+'('+y.n+')*('+expression(missing(y.f))+')',common);}}
 return {n:k.astString(a),f:new Map()};};
 const r=fraction(trig(parse(String(expr))));return N('('+r.n+')/('+expression(r.f)+')');
};
})(globalThis);
