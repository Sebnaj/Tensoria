// Exact local chart for stationary axisymmetric 4D block metrics.
// Free symbols are constants. Unsupported input falls back to the parent kernel.
(function(root){
'use strict';
function compute(matrix,coords,parse){
 const fail=()=>{throw new RangeError('Outside exact chart or polynomial budget')};
 if(coords.length!==4||new Set(coords).size!==4)fail();
 const [t,r,theta,phi]=coords, names=[r,'cos('+theta+')'];
 // Packed monomials: seven base-128 digits, with bounded exponents.
 const digit=(k,i)=>Math.floor(k/128**i)%128;
 let budget=30000000;
 function put(p,k,v){
   v+=(p.get(k)||0n);
   if(v)p.set(k,v);else p.delete(k);
   if(v.toString(16).length>1024||p.size>6000||--budget<0)fail();
 }
 const constant=n=>new Map(n?[[0,BigInt(n)]]:[]);
 const one=constant(1);
 function plus(a,b,s=1n){
   const p=new Map(a);for(const [k,v] of b)put(p,k,s*v);return p;
 }
 function times(a,b){
   const p=new Map();
   for(const [i,u] of a)for(const [j,v] of b){
     for(let m=0;m<names.length;m++)if(digit(i,m)+digit(j,m)>=128)fail();
     put(p,i+j,u*v);
   }
   return p;
 }
 function derivative(p,i){
   const q=new Map();
   for(const [k,v] of p){const n=digit(k,i);if(n)put(q,k-128**i,v*BigInt(n))}
   return q;
 }
 // Exact sparse long division only. A failed division never drops a factor.
 function divide(a,b){
   const q=new Map(),p=new Map(a),d=Math.max(...b.keys()),c=b.get(d);
   while(p.size){
     const k=Math.max(...p.keys()),v=p.get(k);
     if(k<d||v%c)return null;
     for(let m=0;m<names.length;m++)if(digit(k,m)<digit(d,m))return null;
     put(q,k-d,v/c);
     for(const [j,u] of b)put(p,j+k-d,-u*(v/c));
   }
   return q;
 }
 const pool=new Map();
 function intern(p){
   if(!p.size)fail();
   const k=[...p].sort((a,b)=>a[0]-b[0]).join(';');
   if(!pool.has(k))pool.set(k,p);
   return pool.get(k);
 }
 const zero={p:new Map(),d:[]};
 function rat(p,d=[]){
   if(!p.size)return zero;
   const rest=[];
   for(const f of d){
     const q=divide(p,f);
     if(q)p=q;else rest.push(f);
   }
   return {p,d:rest};
 }
 const unit=rat(one),two=rat(constant(2));
 const mul=(a,b)=>!a.p.size||!b.p.size?zero:rat(times(a.p,b.p),a.d.concat(b.d));
 function inv(a){
   if(!a.p.size)fail();
   let p=a.p;
   const factors=[];
   // Split a block determinant using previously seen denominator factors.
   for(const f of pool.values()){
     if(f.size<2)continue;
     let q;
     while((q=divide(p,f))){p=q;factors.push(f)}
   }
   let top=a.d.reduce(times,one);
   if(p.size===1&&p.get(0)===-1n)top=times(top,constant(-1));
   else if(p.size!==1||p.get(0)!==1n)factors.push(intern(p));
   return rat(top,factors);
 }
 function add(a,b,s=1n){
   if(!b.p.size)return a;
   const extra=b.d.slice();let q=b.p;
   for(const f of a.d){
     const i=extra.indexOf(f);
     if(i<0)q=times(q,f);else extra.splice(i,1);
   }
   return rat(plus(extra.reduce(times,a.p),q,s),a.d.concat(extra));
 }
 const sub=(a,b)=>add(a,b,-1n), neg=a=>sub(zero,a);
 function diff(a,i){
   if(!a.p.size||i===0||i===3)return zero;
   let v=rat(derivative(a.p,i-1),a.d);
   for(const f of a.d)v=sub(v,rat(times(a.p,derivative(f,i-1)),a.d.concat([f])));
   return v;
 }
 const X=rat(new Map([[128,1n]])),u=sub(unit,mul(X,X));
 function read(n){
   if(n.kind==='number'&&/^\d{1,40}$/.test(n.value))return rat(constant(BigInt(n.value)));
   if(n.kind==='name'){
     if([t,theta,phi].includes(n.value)||/^TW/.test(n.value))fail();
     if(!names.includes(n.value))names.push(n.value);
     if(names.length>7)fail();
     return rat(new Map([[128**names.indexOf(n.value),1n]]));
   }
   if(n.kind==='unary')return n.op==='-'?neg(read(n.a)):read(n.a);
   if(n.kind==='call'&&n.name==='cos'&&n.args.length===1&&n.args[0].value===theta)return X;
   if(n.kind!=='binary')fail();
   if(n.op==='^'){
     const m=n.b.kind==='unary'&&n.b.op==='-'?-Number(n.b.a.value):Number(n.b.value);
     if(!Number.isInteger(m)||Math.abs(m)>16)fail();
     let base,k=Math.abs(m);
     if(n.a.kind==='call'&&n.a.name==='sin'&&n.a.args.length===1&&n.a.args[0].value===theta&&k%2===0){base=u;k/=2}
     else base=read(n.a);
     let y=unit;while(k--)y=mul(y,base);
     return m<0?inv(y):y;
   }
   const a=read(n.a),b=read(n.b);
   switch(n.op){case '+':return add(a,b);case '-':return sub(a,b);case '*':return mul(a,b);case '/':return mul(a,inv(b));default:fail()}
 }
 const I=[0,1,2,3], grid=f=>I.map(i=>I.map(j=>f(i,j)));
 const g=grid((i,j)=>{
   let ast;
   try{ast=parse(String(matrix[i][j]))}catch{fail()}
   return read(ast);
 });
 for(const i of I)for(const j of I){
   if(i!==j&&!(i+j===3&&i*j===0)&&g[i][j].p.size)fail();
   if(sub(g[i][j],g[j][i]).p.size)fail();
 }
 if(!g[0][3].p.size)fail();
 g[2][2]=mul(g[2][2],inv(u));
 intern(u.p);
 const h=grid(()=>zero),id=inv(sub(mul(g[0][0],g[3][3]),mul(g[0][3],g[0][3])));
 h[0][0]=mul(id,g[3][3]);h[3][3]=mul(id,g[0][0]);h[0][3]=h[3][0]=neg(mul(id,g[0][3]));
 for(const i of [1,2])h[i][i]=inv(g[i][i]);
 const sum=f=>I.map(f).reduce((a,b)=>add(a,b),zero);
 function memo(f){
   const cache=new Map();
   return (...args)=>{const k=args.join();if(!cache.has(k))cache.set(k,f(...args));return cache.get(k)};
 }
 const half=inv(two);
 const C=memo((i,j,k)=>mul(half,sub(add(diff(g[i][k],j),diff(g[i][j],k)),diff(g[j][k],i))));
 const G=memo((i,j,k)=>sum(m=>mul(h[i][m],C(m,j,k))));
 const component=memo((i,j,k,l)=>add(sub(diff(C(i,l,j),k),diff(C(i,k,j),l)),
   sum(m=>sub(mul(C(m,i,l),G(m,j,k)),mul(C(m,i,k),G(m,j,l))))));
 function low(i,j,k,l){
   if(i===j||k===l)return zero;
   if(i>j)return neg(low(j,i,k,l));
   if(k>l)return neg(low(i,j,l,k));
   return 4*i+j>4*k+l?component(k,l,i,j):component(i,j,k,l);
 }
 const mixed=memo((i,j,k,l)=>sum(m=>mul(h[i][m],low(m,j,k,l))));
 const ric=grid((j,l)=>sum(i=>mixed(i,j,i,l)));
 const scalar=sum(i=>sum(j=>mul(h[i][j],ric[i][j])));
 function poly(p){
   return [...p].sort((a,b)=>b[0]-a[0]).map(([k,v])=>{
     const a=names.map((name,i)=>{const n=digit(k,i);return n>1?name+'^'+n:n?name:''}).filter(Boolean);
     if(!a.length||(v!==1n&&v!==-1n))a.unshift(String(v<0n?-v:v));
     return (v<0n?'-':'+')+a.join('*');
   }).join('').replace(/^\+/,'')||'0';
 }
 function show(a,n=0){
   if(!a.p.size)return '0';
   while(n>=2){a=mul(a,u);n-=2}
   if(n<0){a=mul(a,inv(u));n+=2}
   const p=poly(a.p),d=[...new Set(a.d)].map(f=>{
     const k=a.d.filter(x=>x===f).length;return '('+poly(f)+')'+(k>1?'^'+k:'');
   });
   const s=d.length?'('+p+')/('+d.join('*')+')':p;
   return n?'(-sin('+theta+'))*('+s+')':s;
 }
 const count=ix=>ix.filter(i=>i===2).length;
 return {scalar:show(scalar),ric:ric.map((row,i)=>row.map((v,j)=>show(v,count([i,j])))),
   low:memo((...ix)=>show(low(...ix),count(ix))),
   mixed:memo((...ix)=>show(mixed(...ix),count(ix)-(ix[0]===2?2:0)))};
}
root.exactChart052=compute;
const cache=new WeakMap(),mixedData=new WeakMap();
root.TensorKernel=class Exact052 extends root.TensorKernel{
 exact052(){
   const h=this.geometry;
   if(root.TENSORIA_DISABLE_EXACT_052||!h||this.dimension!==4||h.diagonal)return null;
   if(this.dependencies?.size){
     const ids=h.matrix.flat().join(' ').match(/[A-Za-z_]\w*/g)||[];
     if(ids.some(id=>this.dependencies.has(id)))return null;
   }
   if(!cache.has(h)){
     try{
       const chart=compute(h.matrix,h.c,root.parseTensor);
       // Finish within the same budget before exposing any result to a worksheet.
       for(let i=0;i<256;i++){
         const ix=[i>>6,(i>>4)&3,(i>>2)&3,i&3];
         chart.low(...ix);chart.mixed(...ix);
       }
       cache.set(h,chart);
     }
     catch(e){if(!(e instanceof RangeError))throw e;cache.set(h,null)}
   }
   return cache.get(h);
 }
 curvatureTensor(name){
   const t=super.curvatureTensor(name);
   if(name==='Riemann'&&this.exact052())mixedData.set(t.data,this.geometry);
   return t;
 }
 variance(data,from,to){
   if(this.geometry&&mixedData.get(data)===this.geometry&&from.join()==='true,false,false,false'&&to.join()==='false,false,false,false'){
     const exact=this.exact052();
     if(exact)return this.build(4,ix=>exact.low(...ix));
   }
   return super.variance(data,from,to);
 }
 R(i,j){return this.exact052()?.ric[i][j]??super.R(i,j)}
 curvature(){return this.exact052()?.scalar??super.curvature()}
 riemann(...ix){return this.exact052()?.mixed(...ix)??super.riemann(...ix)}
 _lowerR(...ix){return this.exact052()?.low(...ix)??super._lowerR(...ix)}
};
})(globalThis);
