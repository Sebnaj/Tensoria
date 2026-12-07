'use strict';
// Explicit cross-method mathematical checks with actual frozen SymEngine WASM.
// The experimental file is loaded AFTER 0.51c but BEFORE session, not shipped.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(root,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder){
  if(name==='session')require(path.join(__dirname,'geometry-051d-experimental.js'));
  require(path.join(root,name+'.js'));
}
(async()=>{
 const wasm=fs.readFileSync(path.join(root,'vendor/symengine.wasm'));
 const m=await SymEngineModule({wasmBinary:wasm});
 let checks=0;
 const run=(k,s)=>k.run(s+';').at(-1).value;
 const equivalent=(k,x,y,tag)=>{
   assert.equal(k.rational('('+x+')-('+y+')'),'0',tag+': '+x+' != '+y);
   checks++;
 };
 const cases=[
  {name:'Minkowski Cartesian',metric:'loadmetric(minkowskicart)',components:[[1,1],[1,2],[4,4]],scalar:'0'},
  {name:'Unit sphere',metric:'loadmetric(sphere2)',components:[[1,1],[1,2],[2,2]],scalar:'2'},
  {name:'Schwarzschild',metric:'loadmetric(schwarzschild)',components:[[1,1],[1,2],[2,2],[3,3]],scalar:'0'},
  {name:'FLRW flat',metric:'loadmetric(flrwflat)',components:[[1,1],[2,2]],scalar:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
  {name:'Curved off-diagonal 2D',metric:'metric([t,x],[[1,t],[t,2+t^2]])',components:[[1,1],[1,2],[2,2]],scalar:'-1'},
  {name:'Flat off-diagonal 2D',metric:'metric([x,y],[[1+4*x^2,2*x],[2*x,1]])',components:[[1,1],[1,2],[2,2]],scalar:'0'},
 ];
 for(const sample of cases){
  const k=new TensorKernel(m);run(k,sample.metric);
  for(const [a,b] of sample.components){
   const direct=run(k,'ricci('+a+','+b+')');
   const trace=run(k,'ricci_trace051d('+a+','+b+')');
   equivalent(k,trace,direct,sample.name+' R('+a+','+b+')');
  }
  const expected=run(k,'scalar_trace051d()');
  equivalent(k,expected,sample.scalar,sample.name+' trace scalar analytical');
  equivalent(k,expected,run(k,'RicciScalar()'),sample.name+' compare scalar backends');
  console.log('PASS',sample.name);
 }
 // Cache state is stored under the current metric: replacing it must not reuse results.
 const k=new TensorKernel(m);
 run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
 equivalent(k,run(k,'scalar_trace051d()'),'-1','first metric');
 run(k,'metric([t,x],[1,1])');
 equivalent(k,run(k,'scalar_trace051d()'),'0','cache after metric replacement');
 console.log('PASS prototype 0.51d trace Ricci: '+checks+' exact equivalence checks');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
