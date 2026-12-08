'use strict';
/* REAL frozen SymEngine WASM regression for opt-in unified coordinate
 * dependency cache. Not executed through GitHub Actions.
 * Run locally from repository root:
 * node development/geometry-v0.51i-deps/test-dependency-051i.cjs
 * optional --extended and --kerr-spot
 */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(root,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
for(const module of manifest.bridgeOrder){
 if(module==='session'){
  require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51f/geometry-051f-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51g/geometry-051g-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51h-cartan/cartan-051h-experimental.js'));
  require(path.join(__dirname,'dependency-051i-experimental.js'));
 }
 require(path.join(root,module+'.js'));
}
(async()=>{
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
 const run=(k,x)=>k.run(x+';').at(-1).value;
 let count=0;
 const eq=(k,got,wanted,tag)=>{
  let difference;
  try{difference=k.rational('('+got+')-('+wanted+')');}
  catch(e){throw Error(tag+' equivalence check failed: '+e.message);}
  assert.equal(difference,'0',tag+' residual='+String(difference).slice(0,300));
  count++;
 };
 const cases=[
  {name:'Minkowski Cartesian',setup:'loadmetric(minkowskicart)',
    Gamma:[[2,3,3]],R:[[1,1],[1,4],[4,4]],Riemann:[[1,2,1,2]],scalar:'0'},
  {name:'Minkowski spherical',setup:'loadmetric(minkowskispherical)',
    Gamma:[[3,4,4],[4,3,4]],R:[[2,2],[3,3]],Riemann:[[2,3,2,3]],scalar:'0'},
  {name:'Two-sphere',setup:'loadmetric(sphere2)',
    Gamma:[[1,2,2],[2,1,2]],R:[[1,1],[2,2]],Riemann:[[1,2,1,2]],scalar:'2'},
  {name:'Schwarzschild',setup:'loadmetric(schwarzschild)',
    Gamma:[[2,1,1],[1,2,1]],R:[[1,1],[2,2],[3,3]],Riemann:[[1,2,1,2]],scalar:'0'},
  {name:'Flat FLRW',setup:'loadmetric(flrwflat)',
    Gamma:[[1,2,2],[2,1,2]],R:[[1,1],[2,2]],Riemann:[[1,2,1,2]],
    scalar:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
  {name:'Curved off-diagonal 2D',setup:'metric([t,x],[[1,t],[t,2+t^2]])',
    Gamma:[[1,1,2],[2,1,1]],R:[[1,1],[1,2],[2,2]],Riemann:[[1,2,1,2]],scalar:'-1'}
 ];
 if(process.argv.includes('--extended')){
  cases.push({name:'Vaidya',setup:'loadmetric(vaidya)',
   Gamma:[[2,1,1]],R:[[1,1],[1,2],[2,2]],Riemann:[[1,2,1,2]],scalar:'0'});
 }
 for(const c of cases){
  const k=new TensorKernel(m);
  run(k,c.setup);
  const old={};
  for(const ix of c.Gamma)old['G'+ix]=run(k,'christoffel('+ix.join(',')+')');
  for(const ix of c.R)old['R'+ix]=run(k,'ricci('+ix.join(',')+')');
  for(const ix of c.Riemann)old['Rm'+ix]=run(k,'riemann('+ix.join(',')+')');
  old.scalar=run(k,'RicciScalar()');
  run(k,'geometry_mode051i(on)');
  for(const ix of c.Gamma)eq(k,run(k,'christoffel('+ix.join(',')+')'),old['G'+ix],c.name+' Gamma '+ix);
  for(const ix of c.R)eq(k,run(k,'ricci('+ix.join(',')+')'),old['R'+ix],c.name+' Ricci '+ix);
  for(const ix of c.Riemann)eq(k,run(k,'riemann('+ix.join(',')+')'),old['Rm'+ix],c.name+' Riemann '+ix);
  eq(k,run(k,'RicciScalar()'),old.scalar,c.name+' scalar vs existing');
  eq(k,run(k,'RicciScalar()'),c.scalar,c.name+' analytical scalar');
  const statBefore=k._state051i().stats.computed;
  run(k,'RicciScalar()');
  assert.equal(k._state051i().stats.computed,statBefore,c.name+' warm scalar must not recompute');count++;
  console.log('PASS',c.name,run(k,'geometry_cache051i()'));
 }
 // Check genuine shared Riemann -> Ricci contraction on a fresh 2-sphere.
 {
  const k=new TensorKernel(m);
  run(k,'loadmetric(sphere2)');
  run(k,'geometry_mode051i(on)');
  const old=run(k,'ricci(1,1)');
  run(k,'geometry_clearcache051i()');
  for(let c=0;c<k.dimension;c++){
   if(c!==0)run(k,'riemann('+(c+1)+',1,'+(c+1)+',1)');
  }
  const reuseBefore=k._state051i().stats.ricciFromRiemann;
  const result=run(k,'ricci(1,1)');
  eq(k,result,old,'Riemann contraction equals direct Ricci');
  assert.equal(k._state051i().stats.ricciFromRiemann,reuseBefore+1,
   'Ricci must reuse fully available Riemann components');count++;
 }
 {
  const k=new TensorKernel(m);
  run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
  run(k,'geometry_mode051i(on)');
  eq(k,run(k,'RicciScalar()'),'-1','first metric result');
  const old=k._state051i();
  run(k,'metric([t,x],[1,1])');
  assert.notEqual(old,k._state051i(),'metric replacement must invalidate all caches');count++;
  eq(k,run(k,'RicciScalar()'),'0','new metric must be flat');
 }
 if(process.argv.includes('--kerr-spot')){
  const k=new TensorKernel(m);
  run(k,'loadmetric(kerr)');
  run(k,'geometry_mode051i(on)');
  const out=run(k,'christoffel(2,1,1)');
  eq(k,out,'M*(r^2-2*M*r+a^2)*(r^2-a^2*cos(theta)^2)/(r^2+a^2*cos(theta)^2)^3',
    'Kerr Gamma^r_tt');
  console.log('Kerr Gamma chars',out.length,run(k,'geometry_cache051i()'));
  // Full Kerr scalar is intentionally left to a separate bounded process.
 }
 console.log('PASS 0.51i exact comparisons and cache checks:',count);
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
