'use strict';
/* Tensoria v0.51g: real SymEngine WASM exact regression checks.
 * No GitHub Actions. Run locally with Node 22+:
 *   node development/geometry-v0.51g/test-planner-051g.cjs
 * For more expensive extra cases:
 *   node development/geometry-v0.51g/test-planner-051g.cjs --extended
 */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(root,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder){
 if(name==='session'){
  require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51f/geometry-051f-experimental.js'));
  require(path.join(__dirname,'geometry-051g-experimental.js'));
 }
 require(path.join(root,name+'.js'));
}
(async()=>{
 const wasm=fs.readFileSync(path.join(root,'vendor/symengine.wasm'));
 const module=await SymEngineModule({wasmBinary:wasm});
 const run=(k,cmd)=>k.run(cmd+';').at(-1).value;
 let checks=0;
 const same=(k,a,b,tag)=>{
  const residual=k.rational('('+a+')-('+b+')');
  assert.equal(residual,'0',tag+': symbolic difference = '+String(residual).slice(0,400));
  checks++;
 };
 const cases=[
  {name:'Cartesian Minkowski',metric:'loadmetric(minkowskicart)',
   mode:'direct',component:[[1,1],[1,4],[4,4]],scalar:'0'},
  {name:'Spherical Minkowski',metric:'loadmetric(minkowskispherical)',
   mode:'direct',component:[[1,1],[2,2],[3,3],[4,4]],scalar:'0'},
  {name:'Unit sphere',metric:'loadmetric(sphere2)',
   mode:'direct',component:[[1,1],[1,2],[2,2]],scalar:'2'},
  {name:'Schwarzschild',metric:'loadmetric(schwarzschild)',
   mode:'direct',component:[[1,1],[2,2],[3,3]],scalar:'0'},
  {name:'Flat FLRW',metric:'loadmetric(flrwflat)',
   mode:'direct',component:[[1,1],[2,2]],scalar:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
  {name:'Curved off-diagonal 2D',metric:'metric([t,x],[[1,t],[t,2+t^2]])',
   mode:'trace',component:[[1,1],[1,2],[2,2]],scalar:'-1'},
  {name:'Flat off-diagonal 2D',metric:'metric([x,y],[[1+4*x^2,2*x],[2*x,1]])',
   mode:'trace',component:[[1,1],[1,2],[2,2]],scalar:'0'},
 ];
 if(process.argv.includes('--extended'))cases.push(
  {name:'Vaidya',metric:'loadmetric(vaidya)',mode:'trace',
   component:[[1,1],[1,2],[2,2]],scalar:'0'},
  {name:'Reissner Nordstrom',metric:
    'metric([t,r,theta,phi],[-(1-2*M/r+Q^2/r^2),1/(1-2*M/r+Q^2/r^2),r^2,r^2*sin(theta)^2])',
   mode:'direct',component:[[1,1],[2,2],[3,3]],scalar:'0'}
 );
 for(const t of cases){
  const k=new TensorKernel(module);
  run(k,t.metric);
  const info=run(k,'geometry_plan051g()');
  assert.match(info,new RegExp('method='+t.mode));checks++;
  // Compare formulas componentwise, not just their scalar contraction.
  for(const [a,b] of t.component){
   const original=run(k,'ricci('+a+','+b+')');
   const direct=run(k,'ricci_direct051g('+a+','+b+')');
   const trace=run(k,'ricci_trace051g('+a+','+b+')');
   const chosen=run(k,'ricci_planned051g('+a+','+b+')');
   same(k,direct,original,t.name+' direct R('+a+','+b+')');
   same(k,trace,original,t.name+' trace R('+a+','+b+')');
   same(k,chosen,original,t.name+' planned R('+a+','+b+')');
  }
  // The two ways of calculating the scalar must be mathematically identical.
  const directScalar=run(k,'scalar_direct051g()');
  const traceScalar=run(k,'scalar_trace051g()');
  const plannedScalar=run(k,'scalar_planned051g()');
  const established=run(k,'RicciScalar()');
  for(const [key,value] of [['direct',directScalar],['trace',traceScalar],
    ['auto',plannedScalar],['existing',established]])
   same(k,value,t.scalar,t.name+' '+key+' scalar');
  same(k,directScalar,traceScalar,t.name+' cross-method scalar');
  // Deterministic warm-cache result with no extra Ricci computations.
  const state=k._state051g();
  const before=state.stats.ricciTrace+state.stats.ricciDirect;
  assert.equal(run(k,'scalar_planned051g()'),plannedScalar);checks++;
  assert.equal(state.stats.ricciTrace+state.stats.ricciDirect,before);checks++;
  console.log('PASS '+t.name+' | '+info);
 }
 // A metric replacement must invalidate all derived caches and planning.
 {
  const k=new TensorKernel(module);
  run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
  same(k,run(k,'scalar_planned051g()'),'-1','first metric scalar');
  const oldState=k._state051g();
  run(k,'metric([t,x],[1,1])');
  assert.notEqual(k._state051g(),oldState);checks++;
  same(k,run(k,'scalar_planned051g()'),'0','redefined metric scalar');
 }
 // A block-metric determinant trace is verified against the metric contraction.
 {
  const k=new TensorKernel(module);
  run(k,'metric([t,r,theta,phi],[[1,0,0,t],[0,2,0,0],[0,0,3,0],[t,0,0,4]])');
  assert.match(run(k,'geometry_plan051g()'),/trace=blocks/);checks++;
  for(let i=1;i<=4;i++){
   const fromDet=k.connectionTrace051g(i-1,'determinant');
   const fromMetric=k.connectionTrace051g(i-1,'metric');
   const fromBlocks=k.connectionTrace051g(i-1,'blocks');
   same(k,fromDet,fromMetric,'whole determinant vs metric trace '+i);
   same(k,fromBlocks,fromMetric,'block determinant vs metric trace '+i);
   if(i===1)same(k,fromBlocks,'-t/(4-t^2)','analytical nonzero block trace');
  }
 }
 console.log('PASS 0.51g planner: '+checks+' exact and cache checks');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
