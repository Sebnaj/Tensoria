'use strict';
/* Exact mathematical checks against frozen SymEngine. NO GITHUB ACTIONS.
 * Run from repository root:
 * node development/geometry-v0.51j-canonical/test-canonical-051j.cjs
 * Optional expensive component: --kerr-component
 *
 * The opt-in overlays are loaded without experimental d-h so the baseline
 * remains the controlled 0.51c->0.51i geometry path.
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dist=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(dist,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(dist,'vendor/symengine.js'),'utf8'));
for(const file of manifest.bridgeOrder){
 if(file==='session'){
  require(path.join(__dirname,'../geometry-v0.51i-deps/dependency-051i-experimental.js'));
  require(path.join(__dirname,'canonical-051j-experimental.js'));
 }
 require(path.join(dist,file+'.js'));
}
(async()=>{
 const wasm=fs.readFileSync(path.join(dist,'vendor/symengine.wasm'));
 const engine=await SymEngineModule({wasmBinary:wasm});
 const run=(k,src)=>k.run(src+';').at(-1).value;
 let checks=0;
 const eq=(k,a,b,label)=>{
  let residual;
  try{residual=k.rational('('+a+')-('+b+')');}
  catch(e){throw Error(label+': symbolic verification error '+String(e));}
  assert.equal(residual,'0',label+' residual='+String(residual).slice(0,250));
  checks++;
 };
 const tests=[
  {name:'Minkowski spherical',metric:'loadmetric(minkowskispherical)',
   gamma:[[2,3,3]],ricci:[[1,1],[2,2],[3,3]],scalar:'0'},
  {name:'2-sphere',metric:'loadmetric(sphere2)',
   gamma:[[1,2,2],[2,1,2]],ricci:[[1,1],[2,2]],scalar:'2'},
  {name:'Schwarzschild',metric:'loadmetric(schwarzschild)',
   gamma:[[2,1,1]],ricci:[[1,1],[2,2],[3,3]],scalar:'0'},
  {name:'Flat FLRW',metric:'loadmetric(flrwflat)',
   gamma:[[1,2,2]],ricci:[[1,1],[2,2]],
   scalar:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
  {name:'Off-diagonal 2D',metric:'metric([t,x],[[1,t],[t,2+t^2]])',
   gamma:[[1,1,2],[2,1,1]],ricci:[[1,1],[1,2],[2,2]],scalar:'-1'},
 ];
 for(const spec of tests){
  const k=new TensorKernel(engine);
  run(k,spec.metric);
  const old={G:[],R:[],scalar:run(k,'RicciScalar()')};
  for(const indices of spec.gamma)old.G.push(run(k,'christoffel('+indices.join(',')+')'));
  for(const indices of spec.ricci)old.R.push(run(k,'ricci('+indices.join(',')+')'));
  run(k,'geometry_mode051j(on)');
  for(let i=0;i<spec.gamma.length;i++){
   const indices=spec.gamma[i];
   eq(k,run(k,'christoffel('+indices.join(',')+')'),old.G[i],spec.name+' Gamma '+indices);
  }
  for(let i=0;i<spec.ricci.length;i++){
   const indices=spec.ricci[i];
   eq(k,run(k,'ricci('+indices.join(',')+')'),old.R[i],spec.name+' Ricci '+indices);
  }
  const result=run(k,'RicciScalar()');
  eq(k,result,old.scalar,spec.name+' scalar vs legacy');
  eq(k,result,spec.scalar,spec.name+' analytical scalar');
  const before=k._state051i().stats.computed;
  eq(k,run(k,'RicciScalar()'),result,spec.name+' warm cache');
  assert.equal(k._state051i().stats.computed,before,'No warm Ricci recomputation');checks++;
  console.log('PASS '+spec.name,run(k,'geometry_stats051j()'));
 }
 // Non-degenerate metric redefinition resets the cache.
 {
  const k=new TensorKernel(engine);
  run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
  run(k,'geometry_mode051j(on)');
  eq(k,run(k,'RicciScalar()'),'-1','initial metric');
  const old=k._state051i();
  run(k,'metric([t,x],[1,1])');
  assert.notEqual(k._state051i(),old);checks++;
  eq(k,run(k,'RicciScalar()'),'0','redefined metric');
 }
 if(process.argv.includes('--kerr-component')){
  const k=new TensorKernel(engine);
  run(k,'loadmetric(kerr)');
  run(k,'geometry_mode051j(on)');
  eq(k,run(k,'christoffel(2,1,1)'),
   'M*(r^2-2*M*r+a^2)*(r^2-a^2*cos(theta)^2)/(r^2+a^2*cos(theta)^2)^3',
   'Kerr Gamma^r_tt');
  // This is a deliberately difficult test, not claimed to pass until
  // executed under real WASM with sufficient memory.
  eq(k,run(k,'ricci(1,1)'),'0','Kerr R_tt');
 }
 console.log('PASS v0.51j real-WASM curvature checks='+checks);
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
