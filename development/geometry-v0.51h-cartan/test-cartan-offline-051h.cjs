'use strict';
/* Offline structural test for Tensoria 0.51h Cartan overlay.
 * No SymEngine, no GitHub Actions, no external dependencies.
 * This tests zero pruning, exact structural inversion and connection signs
 * against numerical evaluations; it is NOT a GR symbolic regression test.
 */
const assert=require('node:assert/strict');
const path=require('node:path');
class MockKernel {
 constructor(coords){
  this.dimension=coords.length;
  this.coordinates=coords;
  this.activeConditions=new Set();
  this.env=new Map();this.dependencies=new Map();
 }
 reset(){this.activeConditions=new Set();}
 defineMetric(){return 'Metric defined';}
 astString(a){return String(a);}
 scalar(a){return String(a);}
 call(name,e,x){
  if(name==='simplify'||name==='factor')return String(e);
  if(name==='differentiate'){
   if(e===x)return '1';
   if(e==='r'&&x==='r')return '1';
   if(e==='t'&&x==='t')return '1';
   if(e==='sin(theta)'&&x==='theta')return 'cos(theta)';
   return '0';
  }
  throw Error('Unexpected backend operation '+name);
 }
 eval(a){return a;}
}
globalThis.TensorKernel=MockKernel;
require(path.join(__dirname,'cartan-051h-experimental.js'));
const Engine=globalThis.TensorKernel;
function numerical(expression,vars){
 const keys=Object.keys(vars),values=keys.map(k=>vars[k]);
 const math=String(expression).replace(/\^/g,'**')
   .replace(/\b(sin|cos|sqrt|tan|exp|log)\(/g,'Math.$1(');
 const result=Function(...keys,'"use strict"; return ('+math+');')(...values);
 assert.ok(Number.isFinite(result),'Non-finite evaluation for '+expression);
 return result;
}
function close(actual,expected,label,tol=1e-9){
 assert.ok(Math.abs(actual-expected)<=tol,label+': '+actual+' != '+expected);
}
const plane=new Engine(['x','y']);
plane.cartanDefine051h([['1','0'],['0','1']],['1','1']);
assert.equal(plane._Scalar051h(),'0');
assert.equal(plane._C051h(0,0,1),'0');
assert.equal(plane._Gamma051h(1,0,1),'0');
const polar=new Engine(['r','phi']);
polar.cartanDefine051h([['1','0'],['0','r']],['1','1']);
close(numerical(polar._C051h(1,0,1),{r:3}),-1/3,'Polar commutator');
close(numerical(polar._Gamma051h(0,1,1),{r:3}),-1/3,'Polar Gamma^r_phiphi');
close(numerical(polar._Gamma051h(1,0,1),{r:3}),+1/3,'Polar Gamma^phi_rphi');
close(numerical(polar._checkTorsion051h(1,0,1),{r:3}),0,'First Cartan equation');
assert.ok(polar._f051h().conditions.size>0,'Frame determinant exclusions must be retained');
const off=new Engine(['t','x']);
off.cartanDefine051h([['1','t'],['0','2']],['1','1']);
close(numerical(off._f051h().dual[0][1],{t:0.7}),-0.35,'Mixed coframe inverse');
close(numerical(off._metricComponent051h(0,1),{t:0.7}),0.7,'Off-diagonal metric');
close(numerical(off._metricComponent051h(1,1),{t:0.7}),4.49,'Off-diagonal gxx');
const np=new Engine(['t','x']);
np.cartanDefine051h([['1','0'],['0','1']],[['0','-1'],['-1','0']]);
assert.equal(np._Scalar051h(),'0');
close(numerical(np._metricComponent051h(0,1),{}),-1,'Real null Gram metric');
// Newman-Penrose-style constant null Gram matrix; complex m-bar
// conjugation and spin-coefficient identities are not claimed.
const null4=new Engine(['t','r','theta','phi']);
null4.cartanDefine051h(
 [['1','0','0','0'],['0','1','0','0'],['0','0','1','0'],['0','0','0','1']],
 [['0','-1','0','0'],['-1','0','0','0'],
  ['0','0','0','1'],['0','0','1','0']]
);
assert.equal(null4._Scalar051h(),'0');
close(numerical(null4._metricComponent051h(0,1),{}),-1,'NP-style null l-n Gram');
close(numerical(null4._metricComponent051h(2,3),{}),1,'NP-style null m-mbar Gram');
const original=off._f051h();
off.cartanDefine051h([['1','0'],['0','1']],['1','1']);
assert.notEqual(off._f051h(),original,'A frame replacement must not inherit caches');
assert.equal(off._Scalar051h(),'0');
console.log('PASS Cartan 0.51h offline: structure, dual inverse, frame connection, first structure equation, off-diagonal metric, real null Gram, redefinition');
