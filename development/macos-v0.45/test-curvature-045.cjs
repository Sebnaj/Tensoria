'use strict';
// Independent numeric curvature via finite differences of the metric. No SymEngine or Xcode.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const context={DefaultMetrics:[],validateMetricPreset:p=>p};
vm.runInNewContext(fs.readFileSync(path.join(root,'macos/TensorWorksheetMac/Resources/Engine/kernel.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(path.join(root,'macos/TensorWorksheetMac/Resources/Engine/metrics.js'),'utf8'),context);
context.validateMetricPreset=p=>p; // Node VM isolation keeps validation separate from this numeric oracle.
vm.runInNewContext(fs.readFileSync(path.join(root,'development/macos-v0.41/metrics-builtin-041.js'),'utf8'),context);
const presets=new Map(context.DefaultMetrics.map(x=>[x.name,x]));
const required=['kerr','vaidya','ltb','szekeresszafron','szekeresI','szekeresII'];
for(const name of required)assert.ok(presets.has(name),'Missing verified metric preset '+name);
const trigonometry={sin:Math.sin,cos:Math.cos,tan:Math.tan,exp:Math.exp,log:Math.log,sqrt:Math.sqrt,abs:Math.abs};
function evaluate(ast,env,functions){
 if(ast.kind==='number')return Number(ast.value);
 if(ast.kind==='name'){
   if(ast.value==='pi'||ast.value==='Pi')return Math.PI;
   if(!(ast.value in env))throw Error('Unknown numeric variable '+ast.value);
   return env[ast.value];
 }
 if(ast.kind==='unary')return (ast.op==='-'?-1:1)*evaluate(ast.a,env,functions);
 if(ast.kind==='list')return ast.items.map(x=>evaluate(x,env,functions));
 if(ast.kind==='binary'){
  const a=evaluate(ast.a,env,functions),b=evaluate(ast.b,env,functions);
  if(ast.op==='+')return a+b;
  if(ast.op==='-')return a-b;
  if(ast.op==='*')return a*b;
  if(ast.op==='/')return a/b;
  if(ast.op==='^')return Math.pow(a,b);
  throw Error('Unsupported numerical operation '+ast.op);
 }
 if(ast.kind==='call'){
  if(ast.name==='diff'){
   if(ast.args.length!==2||ast.args[1].kind!=='name')throw Error('Only first derivatives are supported by the independent golden evaluator.');
   const variable=ast.args[1].value,center=env[variable];
   if(!Number.isFinite(center))throw Error('Derivative coordinate unavailable: '+variable);
   const h=1e-5*(1+Math.abs(center));
   return (evaluate(ast.args[0],{...env,[variable]:center+h},functions)-
           evaluate(ast.args[0],{...env,[variable]:center-h},functions))/(2*h);
  }
  const args=ast.args.map(x=>evaluate(x,env,functions));
  if(Object.prototype.hasOwnProperty.call(trigonometry,ast.name))return trigonometry[ast.name](...args);
  if(typeof functions[ast.name]==='function')return functions[ast.name](...args);
  throw Error('Unknown numeric function '+ast.name);
 }
 throw Error('Unknown parsed expression '+ast.kind);
}
function metric(name,env,functions={}){
 const preset=presets.get(name);assert.equal(preset.coordinates.length,4);
 const value=evaluate(context.parseTensor(preset.metric),env,functions);
 const m=Array.isArray(value[0])?value:value.map((v,i)=>Array.from({length:4},(_,j)=>i===j?v:0));
 assert.equal(m.length,4);
 assert.ok(m.every(row=>row.length===4));
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  assert.ok(Number.isFinite(m[i][j]),name+' component not finite at the selected regular sample');
  near(m[i][j],m[j][i],name+' metric symmetry');
 }
 return m;
}
function near(a,b,label,tol=2e-7){
 assert.ok(Number.isFinite(a)&&Number.isFinite(b),'Non-finite '+label);
 assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
}

// Independent finite-difference implementation of Ricci and Einstein.
// All indexing is 0-based; signature (-,+,+,+); points avoid coordinate poles.
const N=4;
const matrix=()=>Array.from({length:N},()=>Array(N).fill(0));
const tensor3=()=>Array.from({length:N},matrix);
const tensor4=()=>Array.from({length:N},tensor3);
function inverse4(source){
 const A=source.map((row,i)=>[...row,...Array.from({length:N},(_,j)=>i===j?1:0)]);
 for(let col=0;col<N;col++){
  let pivot=col;
  for(let row=col+1;row<N;row++)if(Math.abs(A[row][col])>Math.abs(A[pivot][col]))pivot=row;
  if(Math.abs(A[pivot][col])<1e-11)throw Error('Singular metric at numerical sample');
  [A[pivot],A[col]]=[A[col],A[pivot]];
  const p=A[col][col];
  for(let j=0;j<2*N;j++)A[col][j]/=p;
  for(let row=0;row<N;row++)if(row!==col){
   const f=A[row][col];
   for(let j=0;j<2*N;j++)A[row][j]-=f*A[col][j];
  }
 }
 return A.map(row=>row.slice(N));
}
function numCurvature(metricAt,position){
 if(position.length!==N)throw Error('Expected four coordinates');
 let evaluations=0;
 const evalAt=x=>{evaluations++;const m=metricAt(x);if(m.length!==N||m.some(row=>row.length!==N))throw Error('Invalid 4D metric');return m;};
 const h=position.map(x=>.0009*(1+Math.abs(x)));
 const shift=(a,i,sign,j,signJ)=>{
  const x=a.slice();x[i]+=sign*h[i];if(j!==undefined)x[j]+=signJ*h[j];
  return evalAt(x);
 };
 const g=evalAt(position),inverse=inverse4(g),dg=tensor3(),ddg=tensor4();
 for(let i=0;i<N;i++){
  const plus=shift(position,i,1),minus=shift(position,i,-1);
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){
   dg[i][a][b]=(plus[a][b]-minus[a][b])/(2*h[i]);
   ddg[i][i][a][b]=(plus[a][b]-2*g[a][b]+minus[a][b])/(h[i]*h[i]);
  }
  for(let j=0;j<i;j++){
   const pp=shift(position,i,1,j,1),pm=shift(position,i,1,j,-1),
         mp=shift(position,i,-1,j,1),mm=shift(position,i,-1,j,-1);
   for(let a=0;a<N;a++)for(let b=0;b<N;b++){
    const val=(pp[a][b]-pm[a][b]-mp[a][b]+mm[a][b])/(4*h[i]*h[j]);
    ddg[i][j][a][b]=val;ddg[j][i][a][b]=val;
   }
  }
 }
 const inverseD=tensor3();
 for(let k=0;k<N;k++)for(let a=0;a<N;a++)for(let b=0;b<N;b++){
  for(let p=0;p<N;p++)for(let q=0;q<N;q++)
   inverseD[k][a][b]-=inverse[a][p]*dg[k][p][q]*inverse[q][b];
 }
 const connection=tensor3(),connectionD=tensor4();
 const first=(d,b,c)=>dg[b][d][c]+dg[c][d][b]-dg[d][b][c];
 const second=(k,d,b,c)=>ddg[k][b][d][c]+ddg[k][c][d][b]-ddg[k][d][b][c];
 for(let a=0;a<N;a++)for(let b=0;b<N;b++)for(let c=0;c<N;c++){
  for(let d=0;d<N;d++)connection[a][b][c]+=0.5*inverse[a][d]*first(d,b,c);
  for(let k=0;k<N;k++)for(let d=0;d<N;d++)
   connectionD[k][a][b][c]+=0.5*(inverseD[k][a][d]*first(d,b,c)+inverse[a][d]*second(k,d,b,c));
 }
 const ricci=matrix();
 for(let mu=0;mu<N;mu++)for(let nu=0;nu<N;nu++)for(let a=0;a<N;a++){
  ricci[mu][nu]+=connectionD[a][a][nu][mu]-connectionD[nu][a][a][mu];
  for(let lam=0;lam<N;lam++)
   ricci[mu][nu]+=connection[a][a][lam]*connection[lam][nu][mu]-connection[a][nu][lam]*connection[lam][a][mu];
 }
 let scalar=0;
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)scalar+=inverse[i][j]*ricci[i][j];
 const einstein=matrix();
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)einstein[i][j]=ricci[i][j]-g[i][j]*scalar/2;
 return {g,ricci,scalar,einstein,evaluations};
}
const close=(a,b,tol,label)=>{
 if(Math.abs(a-b)>tol)throw Error(label+' mismatch: '+a+' vs '+b+' (absolute error '+Math.abs(a-b)+' > '+tol+')');
};
const maxAbs=t=>Math.max(...t.flat().map(x=>Math.abs(x)));
function at(name,coords,params,functions={}){
 const preset=presets.get(name);
 if(!preset)throw Error('Unknown preset '+name);
 const list=preset.coordinates;
 return p=>metric(name,Object.fromEntries([...list.map((k,i)=>[k,p[i]]),...Object.entries(params)]),functions);
}
const points=[
 {name:'minkowskicart',pos:[.6,1.3,-.8,.3],params:{},functions:{}},
 {name:'schwarzschild',pos:[.1,8.7,1.15,.3],params:{M:1.4},functions:{}},
 {name:'kerr',pos:[.2,9.2,1.07,.5],params:{M:1.4,a:.6},functions:{}}
];
for(const sample of points){
 const curv=numCurvature(at(sample.name,null,sample.params,sample.functions),sample.pos);
 const toler=sample.name==='kerr'?.0006:.0003;
 close(maxAbs(curv.ricci),0,toler,sample.name+' Ricci vacuum');
 close(curv.scalar,0,toler,sample.name+' Ricci scalar vacuum');
 console.log('PASS vacuum numerical curvature '+sample.name+'; maxRicci='+maxAbs(curv.ricci).toExponential(3)+' metric evaluations='+curv.evaluations);
}
// Ingoing Vaidya: only G_vv = 2 M_v / r^2 for M=M(v).
const mv=.085;
const vCase={name:'vaidya',position:[.8,7.5,1.05,.3],M:v=>1.2+mv*v};
const cv=numCurvature(at(vCase.name,null,{}, {M:vCase.M}),vCase.position);
const targetV=2*mv/(vCase.position[1]**2);
close(cv.einstein[0][0],targetV,.00015,'Vaidya ingoing G_vv');
close(cv.scalar,0,.0002,'Vaidya scalar curvature zero');
for(let a=0;a<N;a++)for(let b=0;b<N;b++)if(a!==0||b!==0)
 close(cv.einstein[a][b],0,.00025,'Vaidya only G_vv nonzero ['+a+','+b+']');
console.log('PASS Vaidya numeric Einstein: G_vv='+cv.einstein[0][0]+' target='+targetV);
// Homogeneous flat-FLRW subfamilies of LTB, Szekeres I and II, and exponential Szafron.
// a(t)=1+H*t; a_ddot=0. Known G_tt=3(H/a)^2 and spatial G_ij/g_ij=-(H/a)^2.
const H=.13,time=.7,scale=1+H*time,Hubble=H/scale;
const caseFLRW=[
 {name:'ltb',position:[time,2.4,1.13,.3],params:{},functions:{R:(t,r)=>(1+H*t)*r,k:r=>0}},
 {name:'szekeresI',position:[time,2.4,.25,-.4],params:{eps:1},functions:{
  Phi:(t,z)=>(1+H*t)*z,nu:(z,x,y)=>-Math.log((1+x*x+y*y)/2),k:z=>0
 }},
 {name:'szekeresII',position:[time,2.4,.25,-.4],params:{k0:0},functions:{
  Phi:t=>1+H*t,lambda:(t,z)=>0,U:z=>0,V1:z=>0,V2:z=>0,W:z=>.5
 }},
 {name:'szekeresszafron',position:[time,2.4,.25,-.4],params:{},functions:{
  alpha:(t,z,x,y)=>Math.log(1+H*t),beta:(t,z,x,y)=>Math.log(1+H*t)
 }}
];
for(const sample of caseFLRW){
 const curv=numCurvature(at(sample.name,null,sample.params,sample.functions),sample.position);
 close(curv.einstein[0][0],3*Hubble*Hubble,.0012,sample.name+' FLRW G_tt');
 close(curv.scalar,6*Hubble*Hubble,.0015,sample.name+' FLRW scalar');
 for(let i=1;i<N;i++)close(curv.einstein[i][i]/curv.g[i][i],-Hubble*Hubble,.0012,sample.name+' FLRW G_ii/g_ii for '+i);
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)if(i!==j)
  close(curv.einstein[i][j],0,.0012,sample.name+' FLRW off-diagonal '+i+','+j);
 console.log('PASS FLRW subfamily of '+sample.name+'; numeric G_tt='+curv.einstein[0][0]+' target='+3*Hubble*Hubble);
}
console.log('PASS 0.45 independent numerical Ricci/Einstein tests for 8 metrics/models.');
console.log('CONSTRAINT: finite-difference checks are approximate and do not test arbitrary-function symbolic engine output.');
