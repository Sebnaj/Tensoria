'use strict';
/* Cartan 0.51h: real SymEngine mathematical regression suite.
 * Local execution only; no GitHub Actions.
 * Run: node development/geometry-v0.51h-cartan/test-cartan-051h.cjs
 * Optional heavy: --extended, --kerr-metric, --kerr-ricci
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../web/dist');
const manifest=require(path.join(root,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder){
 if(name==='session'){
  require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51f/geometry-051f-experimental.js'));
  require(path.join(__dirname,'../geometry-v0.51g/geometry-051g-experimental.js'));
  require(path.join(__dirname,'cartan-051h-experimental.js'));
 }
 require(path.join(root,name+'.js'));
}
(async()=>{
 const wasm=fs.readFileSync(path.join(root,'vendor/symengine.wasm'));
 const m=await SymEngineModule({wasmBinary:wasm});
 const run=(k,s)=>k.run(s+';').at(-1).value;
 let checks=0;
 const eq=(k,actual,expected,label)=>{
  let residual;
  try{residual=k.rational('('+actual+')-('+expected+')');}
  catch(err){throw Error(label+': failed to prove exact equivalence: '+err.message);}
  assert.equal(residual,'0',label+': residual '+String(residual).slice(0,350));
  checks++;
 };
 const fresh=(dim,coords)=>{const k=new TensorKernel(m);
  run(k,'dim := '+dim);
  run(k,'coord := ('+coords.join(',')+')');
  return k;
 };
 {
  const k=fresh(2,['x','y']);
  run(k,'cartan_define051h([[1,0],[0,1]],[1,1])');
  eq(k,run(k,'cartan_scalar051h()'),'0','Cartesian plane scalar');
  eq(k,run(k,'cartan_ricci051h(1,1)'),'0','Cartesian plane R11');
  eq(k,run(k,'cartan_torsioncheck051h(1,1,2)'),'0','Cartesian plane torsion');
  eq(k,run(k,'cartan_metric051h(2,2)'),'1','Cartesian metric g22');
  console.log('PASS Cartesian plane');
 }
 {
  const k=fresh(2,['r','phi']);
  run(k,'cartan_define051h([[1,0],[0,r]],[1,1])');
  eq(k,run(k,'cartan_structure051h(2,1,2)'),'-1/r','Polar C^phi_rphi');
  eq(k,run(k,'cartan_connection051h(1,2,2)'),'-1/r','Polar Gamma^r_phiphi in frame');
  eq(k,run(k,'cartan_connection051h(2,1,2)'),'1/r','Polar Gamma^phi_rphi in frame');
  eq(k,run(k,'cartan_torsioncheck051h(2,1,2)'),'0','Polar first Cartan structure equation');
  eq(k,run(k,'cartan_scalar051h()'),'0','Polar scalar');
  eq(k,run(k,'cartan_metric051h(2,2)'),'r^2','Polar coordinate metric');
  console.log('PASS Polar plane');
 }
 {
  const k=fresh(2,['theta','phi']);
  run(k,'cartan_define051h([[1,0],[0,sin(theta)]],[1,1])');
  eq(k,run(k,'cartan_scalar051h()'),'2','Unit sphere scalar');
  eq(k,run(k,'cartan_connection051h(1,2,2)'),'-cos(theta)/sin(theta)','Unit sphere frame connection');
  eq(k,run(k,'cartan_metric051h(2,2)'),'sin(theta)^2','Sphere coordinate metric');
  eq(k,run(k,'cartan_torsioncheck051h(2,1,2)'),'0','Sphere zero torsion');
  console.log('PASS Unit sphere');
 }
 {
  const k=fresh(2,['t','x']);
  run(k,'cartan_define051h([[1,t],[0,2]],[1,1])');
  eq(k,run(k,'cartan_metric051h(1,2)'),'t','Off-diagonal reconstructed metric');
  eq(k,run(k,'cartan_metric051h(2,2)'),'4+t^2','Off-diagonal metric g22');
  eq(k,run(k,'cartan_scalar051h()'),'-1/2','Curved off-diagonal scalar');
  eq(k,run(k,'cartan_ricci051h(1,1)'),'-1/4','Off-diagonal Ricci frame 11');
  eq(k,run(k,'cartan_ricci051h(2,2)'),'-1/4','Off-diagonal Ricci frame 22');
  console.log('PASS Curved off-diagonal plane');
 }
 {
  const k=fresh(2,['t','x']);
  run(k,'cartan_define051h([[1,0],[0,1]],[[0,-1],[-1,0]])');
  eq(k,run(k,'cartan_metric051h(1,2)'),'-1','Real null frame metric');
  eq(k,run(k,'cartan_scalar051h()'),'0','Real null frame scalar');
  eq(k,run(k,'cartan_torsioncheck051h(1,1,2)'),'0','Null-frame torsion');
  console.log('PASS Real constant null Gram frame');
 }
 {
  const k=fresh(4,['t','r','theta','phi']);
  run(k,'cartan_define051h([[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]],[[0,-1,0,0],[-1,0,0,0],[0,0,0,1],[0,0,1,0]])');
  eq(k,run(k,'cartan_metric051h(1,2)'),'-1','NP-style l-n Gram');
  eq(k,run(k,'cartan_metric051h(3,4)'),'1','NP-style m-mbar Gram');
  eq(k,run(k,'cartan_scalar051h()'),'0','NP-style constant null frame curvature');
  console.log('PASS Four-dimensional real NP-style Gram');
 }
 {
  const k=fresh(2,['r','phi']);
  run(k,'cartan_define051h([[1,0],[0,r]],[1,1])');
  eq(k,run(k,'cartan_scalar051h()'),'0','First frame scalar');
  const a=k._cartan051h;
  run(k,'cartan_define051h([[1,0],[0,sin(r)]],[1,1])');
  assert.notEqual(k._cartan051h,a,'Redefined frame must invalidate caches');checks++;
  eq(k,run(k,'cartan_scalar051h()'),'2','Redefined sphere-like frame scalar');
  console.log('PASS Frame redefinition and cache invalidation');
 }
 if(process.argv.includes('--extended')){
  const k=fresh(4,['t','r','theta','phi']);
  run(k,'cartan_define051h([[1,0,0,0],[0,1,0,0],[0,0,r,0],[0,0,0,r*sin(theta)]],[-1,1,1,1])');
  eq(k,run(k,'cartan_scalar051h()'),'0','Minkowski spherical orthonormal frame scalar');
  eq(k,run(k,'cartan_ricci051h(3,3)'),'0','Minkowski spherical frame Ricci');
  console.log('PASS Minkowski spherical 4D');
 }
 if(process.argv.includes('--kerr-metric')||process.argv.includes('--kerr-ricci')){
  const k=fresh(4,['t','r','theta','phi']);
  const sig='(r^2+a^2*cos(theta)^2)';
  const del='(r^2-2*M*r+a^2)';
  const A='sqrt('+del+'/'+sig+')';
  const B='sin(theta)/sqrt('+sig+')';
  const C='sqrt('+sig+'/'+del+')';
  const D='sqrt('+sig+')';
  const E='[['+A+',0,0,-a*sin(theta)^2*'+A+'],[0,'+C+',0,0],[0,0,'+D+',0],[-a*'+B+',0,0,(r^2+a^2)*'+B+']]';
  // Carter coframe is an input example, NEVER an engine shortcut.
  run(k,'cartan_define051h('+E+',[-1,1,1,1])');
  const model=[[-1,0],[0,0]]; // Only selected coordinate components are checked.
  eq(k,run(k,'cartan_metric051h(1,1)'),'-1+2*M*r/'+sig,'Kerr g_tt');
  eq(k,run(k,'cartan_metric051h(1,4)'),'-2*M*a*r*sin(theta)^2/'+sig,'Kerr g_tphi');
  eq(k,run(k,'cartan_metric051h(2,2)'),sig+'/'+del,'Kerr g_rr');
  eq(k,run(k,'cartan_metric051h(3,3)'),sig,'Kerr g_thetatheta');
  console.log('PASS Carter coframe metric reproduction (where coframe is real and nonsingular)');
  if(process.argv.includes('--kerr-ricci')){
    // Deliberately not asserted to finish in this experimental release.
    eq(k,run(k,'cartan_ricci051h(1,1)'),'0','Kerr Carter frame R_00');
    eq(k,run(k,'cartan_scalar051h()'),'0','Kerr Carter Ricci scalar');
    console.log('PASS Kerr Carter curvature stress');
  }
  console.log(run(k,'cartan_stats051h()'));
 }
 console.log('PASS Cartan 0.51h: '+checks+' exact mathematical and cache checks');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
