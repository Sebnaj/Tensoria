'use strict';
/* No-WASM coordinate dependency-manager invariant tests.
 * No GitHub Actions; no external packages.
 * Run: node development/geometry-v0.51i-deps/test-dependency-offline-051i.cjs
 */
const assert=require('node:assert/strict');
const path=require('node:path');
class MockKernel{
 constructor(){
  this.dimension=2;
  this.coordinates=['r','phi'];
  this.activeConditions=new Set();
  this.geometry={c:['r','phi'],
   matrix:[['1','0'],['0','r^2']],
   inverse:[['1','0'],['0','1/r^2']]};
  this.baseCalls={G:0,R:0,riemann:0,curvature:0};
  this.backend={differentiate:0,simplify:0,factor:0};
 }
 G(){this.baseCalls.G++;return 'LEGACY_G';}
 R(){this.baseCalls.R++;return 'LEGACY_R';}
 riemann(){this.baseCalls.riemann++;return 'LEGACY_RIEMANN';}
 curvature(){this.baseCalls.curvature++;return 'LEGACY_SCALAR';}
 derivative(){throw Error('Non-jet derivative must bypass norm-expand.');}
 call(op,x,axis){
  if(op==='differentiate'){
   this.backend.differentiate++;
   if(x==='r^2'&&axis==='r')return '2*r';
   if(x==='r'&&axis==='r')return '1';
   return '0';
  }
  if(op==='simplify'||op==='factor'){
   this.backend[op]++;
   return String(x);
  }
  throw Error('Unsupported symbolic operation '+op);
 }
 eval(a){return a;}
 scalar(a){return String(a?.value||a);}
}
globalThis.TensorKernel=MockKernel;
require(path.join(__dirname,'dependency-051i-experimental.js'));
const Kernel=globalThis.TensorKernel;
const k=new Kernel();
assert.equal(k.G(0,0,0),'LEGACY_G');
assert.equal(k.R(0,0),'LEGACY_R');
assert.equal(k.riemann(0,0,0,1),'LEGACY_RIEMANN');
assert.equal(k.curvature(),'LEGACY_SCALAR');
assert.equal(k.eval({kind:'call',name:'geometry_mode051i',args:[{kind:'name',value:'on'}]}),
 'Dependency-driven coordinate geometry enabled');
assert.equal(k._firstKind051i(0,0,0),'0');
const gamma=k.G(0,1,1);
const callsAfter=k.backend.differentiate;
assert.notEqual(gamma,'LEGACY_G');
assert.equal(k.G(0,1,1),gamma);
assert.equal(k.backend.differentiate,callsAfter,'Repeated Gamma must reuse metric derivative cache');
assert.equal(k.G(0,1,0),'0','Structural zero Christoffel');
assert.equal(k._dg051i(1,1,0),'2*r');
assert.equal(k._dg051i(1,1,0),'2*r');
assert.ok(k._state051i().stats.derivativeHits>0,'Derivative cache should have hits');
// Repeated Riemann component should never invoke backend twice.
const riemann=k.riemann(0,1,0,1);
const before=k.backend.differentiate;
assert.equal(k.riemann(0,1,0,1),riemann);
assert.equal(k.backend.differentiate,before,'Riemann reuse should avoid differentiation');
assert.equal(k.riemann(0,1,1,0),'-('+riemann+')','Riemann antisymmetry');
// When every needed R^c_{a c b} is cached, Ricci is obtained by contraction.
const s=k._state051i();
s.memo.set('riemann:0,0,0,1','X');
const derived=k._ricci051i(0,1);
assert.equal(derived,'X');
assert.equal(s.stats.ricciFromRiemann,1);
assert.ok(k._stats051i().includes('cacheEntries='));
const original=s;
k.geometry={c:['x','y'],matrix:[['1','0'],['0','1']],inverse:[['1','0'],['0','1']]};
assert.notEqual(k._state051i(),original,'Metric redefinition must isolate cache');
assert.equal(k.G(0,0,0),'0','New metric must not reuse old Christoffels');
assert.equal(k.curvature(),'0','Flat new metric must have zero curvature');
assert.equal(k.eval({kind:'call',name:'geometry_clearcache051i',args:[]}),
 '0.51i metric-specific dependency cache cleared');
assert.notEqual(k._state051i(),original);
assert.throws(()=>k._budget051i('x'.repeat(18001),'test'),/exceeded/);
// A failed symbolic operation must never poison the cache or leave an
// in-progress marker behind.
assert.throws(()=>k._cache051i('unit:throw',()=>{throw Error('forced');}),/forced/);
assert.equal(k._state051i().memo.has('unit:throw'),false);
assert.equal(k._state051i().pending.has('unit:throw'),false);
// Bounded LRU memory: old entries are evicted instead of retained forever.
for(let i=0;i<900;i++)k._cache051i('unit:LRU:'+i,()=>''+i);
assert.ok(k._state051i().memo.size<=700,'LRU entry count must be bounded');
assert.ok(k._state051i().chars<=320000,'LRU character budget must be bounded');
assert.ok(k._state051i().stats.evictions>0,'LRU cache should evict old entries');
assert.throws(()=>k.eval({kind:'call',name:'geometry_mode051i',args:[{kind:'name',value:'maybe'}]}),/geometry_mode051i/);
assert.match(k.eval({kind:'call',name:'geometry_dependencies051i',args:[]}),/riemann <- christoffel/);
const stateBeforeAssumptions=k._state051i();
k.eval({kind:'call',name:'assume',args:[]});
assert.notEqual(k._state051i(),stateBeforeAssumptions,'Changing assumptions must invalidate cached expressions');
const stateBeforeClearing=k._state051i();
k.eval({kind:'call',name:'clearassumptions',args:[]});
assert.notEqual(k._state051i(),stateBeforeClearing,'Clearing assumptions must invalidate cached expressions');
k.eval({kind:'call',name:'geometry_mode051i',args:[{kind:'name',value:'off'}]});
assert.equal(k.G(0,0,0),'LEGACY_G','Opt-out restores original coordinate backend');
console.log('PASS 0.51i offline: legacy/opt-in dispatch, structural zeros, first-kind cache, differential reuse, Riemann antisymmetry, Ricci reuse, metric reset, cache clear, budget guards');
