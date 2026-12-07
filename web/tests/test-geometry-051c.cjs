'use strict';
// Tensoria 0.51c geometry regression: real SymEngine WASM, arbitrary metrics,
// independent scalar-invariant targets and index symmetry checks.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'../dist');
const manifest=require(path.join(dist,'engine-manifest-050.json'));
assert(manifest.bridgeOrder.includes('geometry-051c'),'0.51c geometry layer missing');
vm.runInThisContext(fs.readFileSync(path.join(dist,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder)require(path.join(dist,name+'.js'));
(async()=>{
 const module=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(dist,'vendor/symengine.wasm'))});
 let checks=0;
 const fresh=()=>new TensorKernel(module);
 const run=(k,s)=>k.run(s+';').at(-1).value;
 const equal=(k,value,target,why)=>{assert.equal(k.rational('('+value+')-('+target+')'),'0',why+' got '+value);checks++;};
 let k=fresh();run(k,'loadmetric(sphere2)');equal(k,run(k,'RicciScalar()'),'2','unit sphere Ricci scalar');
 equal(k,run(k,'kretschmann()'),'4','unit sphere Kretschmann');
 assert.equal(k._gcache().lowR.size,1,'2D single independent Riemann bivector slot');checks++;
 assert.throws(()=>run(k,'weylsquared()'),/2D/);checks++;
 k=fresh();run(k,'loadmetric(minkowskicart)');equal(k,run(k,'RicciScalar()'),'0','Minkowski R');equal(k,run(k,'kretschmann()'),'0','Minkowski K');
 k=fresh();run(k,'loadmetric(schwarzschild)');equal(k,run(k,'RicciScalar()'),'0','Schwarzschild R');
 const K=run(k,'kretschmann()');equal(k,K,'48*M^2/r^6','Schwarzschild K (general result, not hard-coded)');
 assert(K.length<75,'K should be compact rather than a large rational expansion: '+K);checks++;
 assert(k._gcache().lowR.size<=21,'4D Riemann pair symmetry reduction');checks++;
 const old=run(k,'kretschmann()');assert.equal(old,K,'K must be cached for this metric');checks++;
 k=fresh();run(k,'loadmetric(vaidya)');
 equal(k,run(k,'RicciScalar()'),'0','Vaidya R');
 equal(k,run(k,'kretschmann()'),'48*M(v)^2/r^6','Vaidya K (dynamic mass)');
 k=fresh();run(k,'metric([t,r,theta,phi],[-(1-2*M/r+Q^2/r^2),1/(1-2*M/r+Q^2/r^2),r^2,r^2*sin(theta)^2])');
 equal(k,run(k,'RicciScalar()'),'0','Reissner-Nordstrom R');
 equal(k,run(k,'kretschmann()'),'48*M^2/r^6-96*M*Q^2/r^7+56*Q^4/r^8','Reissner-Nordstrom K');
 k=fresh();run(k,'loadmetric(flrwflat)');
 equal(k,run(k,'RicciScalar()'),'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2','flat FLRW R');
 equal(k,run(k,'kretschmann()'),'12*diff(a(t),t,t)^2/a(t)^2+12*diff(a(t),t)^4/a(t)^4','flat FLRW K');
 for(const [metric,R,K,ricci] of [
  ['metric([t,x],[[1,t],[t,2+t^2]])','-1','1','-1/2'],
  ['metric([t,x],[[1,t^2],[t^2,2+t^4]])','-6*t^2','36*t^4','-3*t^2']
 ]){
  k=fresh();run(k,metric);equal(k,run(k,'RicciScalar()'),R,'non-diagonal curved 2D R');
  equal(k,run(k,'kretschmann()'),K,'non-diagonal curved 2D K');
  equal(k,run(k,'ricci(1,1)'),ricci,'non-diagonal curved 2D R_11');
  const A=run(k,'riemann(1,2,1,2)'),B=run(k,'riemann(1,2,2,1)');equal(k,'('+A+')+('+B+')','0','Riemann antisymmetry');
  const l=k._lowerR(0,1,0,1);equal(k,'('+l+')+('+k._lowerR(1,0,0,1)+')','0','lowered R antisymmetry in first pair');
 }
 // Geometry-cache invalidation on a new metric in the same worksheet kernel.
 k=fresh();run(k,'metric([t,x],[[1,t],[t,2+t^2]])');equal(k,run(k,'kretschmann()'),'1','first metric invariant');
 run(k,'metric([t,x],[1,1])');equal(k,run(k,'kretschmann()'),'0','new metric must not reuse old Riemann/derivative cache');
 // Snapshot restoration must preserve Map-based curvature caches without special handling.
 const session=new WorksheetSession(k);const packet=session.export();const restored=new WorksheetSession(fresh());restored.import(packet);
 assert.equal(run(restored.kernel,'kretschmann()'),'0');checks++;
 assert(!JSON.stringify(packet).includes('_sparse051c'),'Geometric derivative caches should not be in worksheet snapshots');checks++;
 // Kerr is included as a true non-diagonal metric smoke test. The full Kerr
 // Kretschmann remains a separate bounded stress test, NOT a passed identity.
 k=fresh();run(k,'loadmetric(kerr)');assert.equal(k.dimension,4);checks++;
 assert(k.geometry.matrix[0][3]!=='0');checks++;
 console.log('PASS 0.51c general geometry: '+checks+' assertions; Minkowski, sphere, Schwarzschild, Vaidya, Reissner-Nordstrom, FLRW, two curved non-diagonal metrics, cache invalidation, Kerr loading.');
})().catch(err=>{console.error(err.stack||err);process.exitCode=1;});
