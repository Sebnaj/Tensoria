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
 // Raise one slot at a time, cancelling factors before the next contraction.
 const scale=(n,v)=>mul(rat(constant(n)),v);
 const ein=grid((i,j)=>sub(ric[i][j],mul(half,mul(g[i][j],scalar))));
 const exterior=(B,i,j,k,l)=>sub(mul(g[i][k],B[j][l]),mul(g[i][l],B[j][k]));
 const sixth=inv(rat(constant(6)));
 const W=memo((i,j,k,l)=>add(sub(low(i,j,k,l),
   mul(half,sub(exterior(ric,i,j,k,l),exterior(ric,j,i,k,l)))),
   mul(mul(sixth,scalar),exterior(g,i,j,k,l))));
 function raise(T,n){
   return memo((...ix)=>sum(m=>{
     const f=h[ix[n]][m];if(!f.p.size)return zero;
     const copy=ix.slice();copy[n]=m;return mul(f,T(...copy));
   }));
 }
 const raised=raise(raise(raise(mixed,1),2),3);
 const pairs=I.flatMap(i=>I.filter(j=>j>i).map(j=>[i,j]));
 const K=memo(()=>{
   let v=zero;
   for(let i=0;i<6;i++)for(let j=i;j<6;j++){
     const ix=pairs[i].concat(pairs[j]);
     v=add(v,scale(i===j?4:8,mul(low(...ix),raised(...ix))));
   }
   return v;
 });
 const RR=memo(()=>{
   const up=raise(raise((i,j)=>ric[i][j],0),1);
   return sum(i=>sum(j=>mul(ric[i][j],up(i,j))));
 });
 const WW=memo(()=>add(sub(K(),scale(2,RR())),scale(2,mul(sixth,mul(scalar,scalar)))));
 const verify=memo(()=>{
   const check=(v,msg)=>{if(v.p.size)throw Error('Failed: '+msg)};
   for(const i of I)for(const j of I){
     check(sub(sum(k=>mul(g[i][k],h[k][j])),i===j?unit:zero),'inverse');
     check(sub(ric[i][j],ric[j][i]),'Ricci symmetry');
     check(sum(k=>sum(l=>mul(h[k][l],W(k,i,l,j)))),'Weyl trace');
     check(sub(ric[i][j],sum(k=>sum(l=>mul(h[k][l],component(k,i,l,j))))),'Ricci contraction');
     for(const k of I){
       check(sub(diff(g[i][j],k),sum(m=>add(mul(g[m][j],G(m,k,i)),mul(g[i][m],G(m,k,j))))),'metric compatibility');
       for(const l of I){
         const v=component(i,j,k,l);
         check(sub(v,low(i,j,k,l)),'Riemann symmetry');
         check(add(v,add(low(i,k,l,j),low(i,l,j,k))),'Bianchi');
       }
     }
   }
   return '1';
 });
 // Extract a signed integer content and common monomial without changing the stored value.
 function factored(p){
   if(p.size<2)return poly(p);
   const gcd=(a,b)=>b?gcd(b,a%b):a;
   let c=0n;const exp=names.map(()=>128);
   for(const [k,v] of p){
     c=gcd(c,v<0n?-v:v);
     exp.forEach((n,i)=>exp[i]=Math.min(n,digit(k,i)));
   }
   const k=exp.reduce((v,n,i)=>v+n*128**i,0);
   if(!k&&c===1n)return poly(p);
   const first=[...p].sort(([a],[b])=>digit(b,0)-digit(a,0)||a-b)[0];
   if(first[1]<0n)c=-c;
   return poly(new Map([[k,c]]))+'*('+poly(divide(p,new Map([[k,c]])))+')';
 }
 function format(source,mode,aliases=[]){
   if(!['simplified','factored','compact'].includes(mode))return source;
   let odd=false;
   if(source.startsWith('(-sin('+theta+'))*(')){odd=true;source=source.slice(source.indexOf('*(')+2,-1)}
   const v=read(parse(source));
   const known=[];
   if(mode==='compact')for(const [key,expr] of aliases){
     try{const q=read(parse(expr));if(!q.d.length&&q.p.size>1)known.push([key,q.p])}catch{}
   }
   const display=p=>{
     for(const [key,q] of known)if(!plus(p,q,-1n).size)return key;
     return mode==='simplified'?poly(p):factored(p);
   };
   const den=[...new Set(v.d)].map(f=>{
     const n=v.d.filter(x=>x===f).length;
     return '('+display(f)+')'+(n===1?'':'^'+n);
   });
   const out=den.length?'('+display(v.p)+')/('+den.join('*')+')':display(v.p);
   return odd?'(-sin('+theta+'))*('+out+')':out;
 }
 const count=ix=>ix.filter(i=>i===2).length;
 const inverse=grid((i,j)=>show(h[i][j],-count([i,j])));
 const determinant=show(mul(u,mul(mul(g[1][1],g[2][2]),inv(id))));
 return {inverse,determinant,format,verify,
   isZero:source=>{try{return !read(parse(source)).p.size}catch{return false}},
   invariant:memo(n=>show(({kretschmann:K,riccisquared:RR,weylsquared:WW})[n]())),
   ein:(i,j)=>show(ein[i][j],count([i,j])),weyl:memo((...ix)=>show(W(...ix),count(ix))),
   scalar:show(scalar),ric:ric.map((row,i)=>row.map((v,j)=>show(v,count([i,j])))),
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
   const a=this.exact052();
   if(a&&(name==='Weyl'||name==='Einstein')){
     const n=name==='Weyl'?4:2;
     return {data:this.build(n,ix=>n===4?a.weyl(...ix):a.ein(...ix)),variance:Array(n).fill(false),conditions:this.geometry.conditions||[]};
   }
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


// 0.55: shared commands and editable solutions. Geometry is evaluated from each matrix.
(function(root){
'use strict';
const parse=root.parseTensor, coords=['t','r','theta','phi'];
const presets=[];
for(const [name,label,charge,de] of [
 ['kerrnewman','Kerr-Newman',true,false],['kerrds','Kerr-de Sitter',false,true],
 ['kerrnewmands','Kerr-Newman-de Sitter',true,true]]){
 const d='Delta(r)',s='Sigma(r,theta)',u='sin(theta)^2',b=de?'Polar(theta)':'1',x=de?'(1+Lambda*a^2/3)':'1',A='(r^2+a^2)';
 const cross='a*'+u+'*('+d+'-'+b+'*'+A+')/('+s+'*'+x+')';
 const rows=[['(-'+d+'+'+b+'*a^2*'+u+')/'+s,0,0,cross],[0,s+'/'+d,0,0],[0,0,s+'/'+b,0],[cross,0,0,u+'*('+b+'*'+A+'^2-'+d+'*a^2*'+u+')/('+s+'*'+x+'^2)']];
 const defs=[['Sigma',['r','theta'],'r^2+a^2*cos(theta)^2'],['Delta',['r'],A+(de?'*(1-Lambda*r^2/3)':'')+'-2*M*r'+(charge?'+Q^2':'')]];
 if(de)defs.push(['Polar',['theta'],'1+Lambda*a^2*cos(theta)^2/3']);
 presets.push({name,label,coordinates:coords,metric:'['+rows.map(row=>'['+row.join(',')+']').join(',')+']',
   dependencies:defs.map(([name,args])=>({name,args})),
   associatedEquations:defs.map(([n,args,v])=>'eq'+n+' := '+n+'('+args.join(',')+') = '+v),
   notes:'Boyer-Lindquist, signature (-,+,+,+). M,a'+(charge?',Q':'')+(de?',Lambda':'')+'. Local regular chart only.'});
}
for(const [name,label,f] of [['rn','Reissner-Nordstrom','(1-2*M/r+Q^2/r^2)'],['kottler','Schwarzschild-de Sitter','(1-2*M/r-Lambda*r^2/3)']]){
 presets.push({name,label,coordinates:coords,dependencies:[],metric:'[-'+f+',1/'+f+',r^2,r^2*sin(theta)^2]',notes:'Static chart, signature (-,+,+,+).'});
}
for(const p of presets){
 root.validateMetricPreset(p);
 if(!root.DefaultMetrics.some(x=>x.name===p.name))root.DefaultMetrics.push(p);
}
const integer=a=>{
 const sign=a.kind==='unary'&&a.op==='-'?-1:1,node=sign<0?a.a:a;
 if(node.kind!=='number'||!/^\d{1,12}$/.test(node.value))throw Error('Use integer endpoints.');
 return sign*Number(node.value);
};
function safe(a){
 if(a.kind==='number'||a.kind==='name')return;
 if(a.kind==='binary'&&a.op!=='='){safe(a.a);safe(a.b);return}
 if(a.kind==='unary'){safe(a.a);return}
 if(a.kind==='call'&&['sin','cos','tan','sqrt','log','exp','atan','acos','asin','sinh','cosh','abs'].includes(a.name)){a.args.forEach(safe);return}
 throw Error('Use scalar coordinate expressions only.');
}
const Parent=root.TensorKernel;
root.TensorKernel=class Geometry055 extends Parent{
 tryBlock055(matrix){
   if(this.dimension!==4||matrix[0][3]==='0'||root.TENSORIA_DISABLE_EXACT_052)return false;
   const ids=matrix.flat().join(' ').match(/[A-Za-z_]\w*/g)||[];
   if(ids.some(id=>this.dependencies.has(id)))return false;
   try{
     const chart=root.exactChart052(matrix,this.coordinates,parse);
     this.activeConditions.add(chart.determinant);
     this.activeConditions.add('sin('+this.coordinates[2]+')');
     this.geometry={diagonal:false,conditions:[...this.activeConditions],c:this.coordinates,g:matrix.map((row,i)=>row[i]),matrix,inverse:chart.inverse,G:new Map(),R:new Map()};
     return true;
   }catch(e){if(e instanceof RangeError)return false;throw e}
 }
 chart055(args){
   const g=this.metricData(false),c=this.geometry.c,n=c.length;
   if(args.length!==2||args.some(x=>x.kind!=='list'||x.items.length!==n))throw Error('transformmetric([new coordinates],[old coordinates as functions of new])');
   const y=args[0].items.map(e=>this.symbol(e));
   if(new Set(y).size!==n||y.some(v=>['pi','Pi','E','g'].includes(v)))throw Error('Use distinct coordinates.');
   const symbols=new Set(g.flat().join(' ').match(/[A-Za-z_]\w*/g));
   if(y.some(v=>symbols.has(v)&&!c.includes(v)))throw Error('A new coordinate collides with a metric parameter.');
   args[1].items.forEach(safe);
   const map=args[1].items.map(e=>this.scalar(this.eval(e)));
   const vars=new Set(map.join(' ').match(/[A-Za-z_]\w*/g));
   if(c.some(x=>vars.has(x)&&!y.includes(x)))throw Error('Replace all old coordinates.');
   const J=map.map(e=>y.map(v=>this.derivative(e,v)));
   const det=this.rational(this.determinant(J));
   if(det==='0')throw Error('Singular Jacobian.');
   const rules=new Map(c.map((x,i)=>[x,map[i]]));
   const m=g.map(row=>row.map(v=>this.substituteMany(v,rules)));
   const conditions=[...this.activeConditions];this.activeConditions.clear();
   for(const v of conditions)this.activeConditions.add(this.substituteMany(v,rules));
   this.activeConditions.add(det);
   return y.map((_,i)=>y.map((_,j)=>{
     const parts=[];
     for(let a=0;a<n;a++)for(let b=0;b<n;b++){
       const factors=[J[a][i],m[a][b],J[b][j]];
       if(!factors.includes('0'))parts.push(factors.map(v=>'('+v+')').join('*'));
     }
     return parts.length?this.rational(parts.join('+')):'0';
   }));
 }
 eval(ast){
   if(ast?.kind!=='call')return super.eval(ast);
   const n=ast.name,A=ast.args;
   if(n==='transformmetric')return this.chart055(A);
   if(n==='chartscalar'){
     const m=this.chart055(A),names=A[0].items.map(x=>x.value);
     if(m.flat().some(x=>/TWJET/.test(x)))throw Error('Expand functional dependencies before chartscalar.');
     const k=new root.TensorKernel(this.m);
     k.eval(parse('metric(['+names.join(',')+'],'+this.text(m)+')'));
     for(const v of k.geometry.conditions||[])this.activeConditions.add(v);
     return k.curvature();
   }
   if(n==='limitcheck'){
     const target=A[0]?.value,p=this.metricPresets.get(target);
     if(!p||JSON.stringify(p.coordinates)!==JSON.stringify(this.geometry?.c))throw Error('Use a preset in the same coordinate system.');
     const actual=this.eval({kind:'call',name:'limitmetric',args:A.slice(1)});
     const k=new root.TensorKernel(this.m);k.metricPresets=this.metricPresets;
     k.eval(parse('loadmetric('+target+')'));
     const expected=k.geometry.matrix;
     for(const v of k.geometry.conditions||[])this.activeConditions.add(v);
     const chart=this.exact052();
     for(let i=0;i<actual.length;i++)for(let j=0;j<actual.length;j++){
       const residual='('+actual[i][j]+')-('+expected[i][j]+')';
       if(chart&&chart.isZero(residual))continue;
       if(this.rational(residual)!=='0')throw Error('Equality not proved at component '+(i+1)+','+(j+1));
     }
     return '1';
   }
   if(n==='limitmetric'){
     const g=this.metricData(false);
     if(!A.length)throw Error('limitmetric(a=0)');
     const rules=new Map();
     for(const eq of A){
       if(eq.kind!=='binary'||eq.op!=='=')throw Error('Use parameter=value.');
       const v=this.symbol(eq.a);safe(eq.b);
       if(this.geometry.c.includes(v)||rules.has(v)||!g.flat().some(s=>(s.match(/[A-Za-z_]\w*/g)||[]).includes(v)))throw Error('Choose a distinct metric parameter.');
       rules.set(v,this.scalar(this.eval(eq.b)));
     }
     const m=g.map(row=>row.map(e=>this.rational(this.substituteMany(e,rules))));
     for(const v of [...this.activeConditions]){
       const out=this.rational(this.substituteMany(v,rules));
       if(out==='0')throw Error('Outside the original domain.');
       this.activeConditions.delete(v);this.activeConditions.add(out);
     }
     return m;
   }
   if(n==='assumptions'&&!A.length){
     return super.eval(ast).map(s=>s.replace(/interval:(-?\d+):(-?\d+)/g,'in ($1, $2)'));
   }
   if(n==='assume'&&A.length===3){
     const x=this.symbol(A[0]),lo=integer(A[1]),hi=integer(A[2]);
     if(lo>=hi)throw Error('Expected an open interval with lower < upper.');
     const facts=this._facts().get(x)||new Set();
     const prev=[...facts].find(t=>t.startsWith('interval:'));
     const [,l,h]=prev?prev.split(':'):['',lo,hi];
     const a=Math.max(lo,+l),b=Math.min(hi,+h);
     if(a>=b)throw Error('Disjoint intervals.');
     super.eval(parse('assume('+x+','+(a>=0?'positive':b<=0?'negative':'real')+')'));
     const set=this._facts().get(x);if(prev)set.delete(prev);set.add('interval:'+a+':'+b);
     return a+' < '+x+' < '+b;
   }
   if(n==='refine'&&A.length===1){
     safe(A[0]);
     const e=A[0];
     if(e.kind==='call'&&e.name==='abs'&&e.args.length===1&&e.args[0].kind==='name'){
       const x=e.args[0].value,f=this._facts().get(x);
       if(f?.has('positive'))return x;
       if(f?.has('negative'))return '-'+x;
     }
     return this.eval({kind:'call',name:'simplify',args:A});
   }
   if(['kretschmann','riccisquared','weylsquared','verifygeometry'].includes(n)){
     if(A.length)throw Error('Expected '+n+'().');
     this.metricData(false);
     const chart=this.exact052();
     if(chart)return n==='verifygeometry'?chart.verify():chart.invariant(n);
     if(n==='verifygeometry')throw Error('Full verification requires the rational rotating chart. Use checkgeometry() for this metric.');
   }
   return super.eval(ast);
 }
 run(source){
   const out=super.run(source);
   if(!this.geometry||out.some(r=>/\b(?:restart|loadmetric|metric)\s*\(/.test(r.input))||!out.some(r=>/\b(riemann|ricci|weyl|einstein|riccisquared|weylsquared|kretschmann)\s*\(/.test(r.input)))return out;
   const chart=this.exact052();if(!chart)return out;
   const aliases=[];
   for(const [key,v] of this.env){
     if(!key.startsWith('eq')||!this.isEquation(v))continue;
     const jet=this.jets.get(String(v.lhs));
     if(jet&&!jet.orders.some(Boolean))aliases.push([jet.name+'('+jet.coords.join(',')+')',String(v.rhs)]);
   }
   for(const r of out){
     if(typeof r._value!=='string'||!r.input.match(/^\s*(?:\w+\s*:=\s*)?(riemann|ricci|weyl|einstein|riccisquared|weylsquared|kretschmann)\s*\([^()]*\)\s*;?$/))continue;
     try{
       const modes=['original','simplified','factored','compact'];
       const forms=modes.map(m=>chart.format(r._value,m,aliases));
       if(new Set(forms).size>1)r.forms055=forms;
     }catch{/* Formatting is optional. Preserve the exact expression. */}
   }
   return out;
 }
};
})(globalThis);
