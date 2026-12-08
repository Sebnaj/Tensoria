'use strict';
/* Exact regression suite for the 0.51f experimental factored geometry backend.
 * Real frozen SymEngine WASM; NO GitHub Actions, and no change to shipped app.
 * Run: node development/geometry-v0.51f/test-factored-051f.cjs
 * Run bounded Kerr Christoffel spot test separately: ... --kerr
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(root,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder){
  if(name==='session'){
    require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
    require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
    require(path.join(__dirname,'geometry-051f-experimental.js'));
  }
  require(path.join(root,name+'.js'));
}
(async()=>{
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
 const run=(k,s)=>k.run(s+';').at(-1).value;
 let checks=0;
 const equal=(k,a,b,tag)=>{
   const residual=k.rational('('+a+')-('+b+')');
   assert.equal(residual,'0',tag+' residual='+String(residual).slice(0,300));
   checks++;
 };
 const tests=[
  {name:'Sphere',metric:'loadmetric(sphere2)',
   G:[[2,1,2],[1,2,2]],R:[[1,1],[2,2]],scalar:'2'},
  {name:'Minkowski spherical',metric:'loadmetric(minkowskispherical)',
   G:[[2,3,3],[3,2,3]],R:[[1,1],[2,2],[3,3]],scalar:'0'},
  {name:'Schwarzschild',metric:'loadmetric(schwarzschild)',
   G:[[2,1,1],[1,2,1]],R:[[1,1],[2,2],[3,3]],scalar:'0'},
  {name:'FLRW',metric:'loadmetric(flrwflat)',
   G:[[1,2,2],[2,1,2]],R:[[1,1],[2,2]],
   scalar:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
  {name:'Curved off-diagonal 2D',metric:'metric([t,x],[[1,t],[t,2+t^2]])',
   G:[[1,1,2],[2,1,1]],R:[[1,1],[1,2],[2,2]],scalar:'-1'},
 ];
 for(const t of tests){
   const k=new TensorKernel(m);
   run(k,t.metric);
   for(const [a,b,c] of t.G)
     equal(k,run(k,'christoffel_factored051f('+a+','+b+','+c+')'),
         run(k,'christoffel('+a+','+b+','+c+')'),t.name+' Gamma('+a+','+b+','+c+')');
   for(const [a,b] of t.R)
     equal(k,run(k,'ricci_factored051f('+a+','+b+')'),
         run(k,'ricci('+a+','+b+')'),t.name+' Ricci('+a+','+b+')');
   equal(k,run(k,'scalar_factored051f()'),t.scalar,t.name+' analytical Ricci scalar');
   equal(k,run(k,'scalar_factored051f()'),run(k,'RicciScalar()'),t.name+' scalar cross-check');
   const stats=run(k,'geometry_stats051f()');
   assert.match(stats,/derivativeHits=\d+/);checks++;
   console.log('PASS '+t.name+' ('+stats+')');
 }
 // Domain and metric-cache isolation: different geometry objects must not
 // reuse previously computed Gamma/Ricci results.
 {
   const k=new TensorKernel(m);
   run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
   equal(k,run(k,'scalar_factored051f()'),'-1','first metric');
   run(k,'metric([t,x],[1,1])');
   equal(k,run(k,'scalar_factored051f()'),'0','new metric cache reset');
 }
 // Kerr is an expensive optional stress test; do not claim complete Kerr
 // Ricci scalar or Kretschmann are verified here.
 if(process.argv.includes('--kerr')){
   const k=new TensorKernel(m);
   run(k,'loadmetric(kerr)');
   const compact=run(k,'christoffel_factored051f(2,1,1)');
   const target='M*(r^2-2*M*r+a^2)*(r^2-a^2*cos(theta)^2)/(r^2+a^2*cos(theta)^2)^3';
   equal(k,compact,target,'Kerr Gamma^r_tt analytic target');
   const old=run(k,'christoffel(2,1,1)');
   equal(k,compact,old,'Kerr Gamma^r_tt direct comparison');
   console.log('Kerr Gamma^r_tt length: factored='+compact.length+', direct='+old.length);
   console.log(run(k,'geometry_stats051f()'));
 }
 console.log('PASS 0.51f: '+checks+' exact comparisons.');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
