'use strict';
// Experimental 0.51e mathematical tests. Run locally with Node 22+.
// No GitHub Actions workflow is configured for this branch.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(root,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder){
  if(name==='session'){
    require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
    require(path.join(__dirname,'geometry-051e-experimental.js'));
  }
  require(path.join(root,name+'.js'));
}
(async()=>{
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
 const run=(k,s)=>k.run(s+';').at(-1).value;
 let checks=0;
 const eq=(k,a,b,tag)=>{
   assert.equal(k.rational('('+a+')-('+b+')'),'0',tag+' expected '+b+' received '+a);
   checks++;
 };
 // A connected block cannot bypass the original metric handling.
 let k=new TensorKernel(m);
 run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
 assert.equal(k.geometry.structural051e,undefined);checks++;
 eq(k,run(k,'RicciScalar()'),'-1','connected off-diagonal metric');
 // Disconnected but non-contiguous 2x2 block in 4D.
 k=new TensorKernel(m);
 run(k,'metric([t,r,theta,phi],[[-1,0,0,b],[0,2,0,0],[0,0,3,0],[b,0,0,4]])');
 assert.deepEqual(k.geometry.structural051e.blocks,[[0,3],[1],[2]]);checks++;
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
   const contraction=Array.from({length:4},(_,s)=>
     '('+k.geometry.matrix[i][s]+')*('+k.geometry.inverse[s][j]+')'
   ).join('+');
   eq(k,contraction,i===j?'1':'0','metric inverse '+i+','+j);
 }
 eq(k,k.geometry.structural051e.determinant,'6*(-4-b^2)','determinant');
 // Kerr block structure without calling its full symbolic curvature.
 k=new TensorKernel(m);run(k,'loadmetric(kerr)');
 assert.deepEqual(k.geometry.structural051e.blocks,[[0,3],[1],[2]]);checks++;
 for(const [i,j] of [[0,0],[0,3],[3,3],[1,1],[2,2]])
   eq(k,Array.from({length:4},(_,s)=>
     '('+k.geometry.matrix[i][s]+')*('+k.geometry.inverse[s][j]+')'
   ).join('+'),i===j?'1':'0','Kerr inverse '+i+','+j);
 // Compact Christoffel is opt-in and must preserve the component value.
 const component=run(k,'christoffel(2,1,1)');
 eq(k,run(k,'christoffel_compact051e(2,1,1)'),component,'Christoffel identity');
 // Metric redefinition must not reuse stale inverse/trace caches.
 k=new TensorKernel(m);
 run(k,'metric([t,x],[[1,t],[t,2+t^2]])');
 run(k,'metric([t,x],[1,1])');
 eq(k,run(k,'scalar_trace051d()'),'0','trace after metric change');
 console.log('PASS 0.51e structural matrix inversion: '+checks+' checks');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
