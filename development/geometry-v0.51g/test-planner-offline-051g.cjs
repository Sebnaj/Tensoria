'use strict';
/* No-WASM structural smoke test. It does not certify Ricci mathematics.
 * Run: node development/geometry-v0.51g/test-planner-offline-051g.cjs
 */
const assert=require('node:assert/strict');
const path=require('node:path');
class MockKernel {
 constructor(matrix,inverse,extra={}){
  this.geometry={matrix,inverse,c:['x','y','z','w'].slice(0,matrix.length),...extra};
  this.dimension=matrix.length;
  this.activeConditions=new Set();
 }
 _zero(v){return v==='0'}
 _graph051f(){
  return {
   prod(...v){const f=v.filter(x=>x!=='1');return f.includes('0')?'0':f.length?f.map(x=>'('+x+')').join('*'):'1';},
   sum(terms){const kept=terms.filter(([v,n])=>n&&v!=='0');
    return kept.length?kept.map(([v,n])=>(n<0?'-':'')+'('+v+')').join('+'):'0';}
  };
 }
 _compact051f(value){return value;}
 _diff051f(expression,coordinate){
  if(expression==='d'&&coordinate==='x')return 'dx';
  return '0';
 }
 gamma051f(){return '0';}
 ricciFactored051f(){return '0';}
 metricData(){}
 eval(a){if(a.kind==='number')return a.value;return a;}
 scalar(v){return String(v);}
}
globalThis.TensorKernel=MockKernel;
require(path.join(__dirname,'geometry-051g-experimental.js'));
const K=globalThis.TensorKernel;
const zero=[[ '1','0'],['0','1']];
const diag=new K(zero,zero);
assert.equal(diag._plan051g().method,'direct');
assert.equal(diag._plan051g().traceMethod,'metric');
assert.equal(diag.scalarPlanned051g(),'0');
assert.equal(diag.scalarPlanned051g('trace'),'0');
assert.equal(diag.ricciPlanned051g(0,0),'0');
assert.equal(diag._state051g().stats.ricciDirect,2);
assert.match(diag.plannerInfo051g(),/method=direct/);
const offMat=[['1','b'],['b','1']];
const offInv=[['A','B'],['B','A']];
const off=new K(offMat,offInv,{structural051e:{determinant:'d',blocks:[[0,1]]}});
assert.equal(off._plan051g().method,'trace');
assert.equal(off._plan051g().traceMethod,'determinant');
const t=off.connectionTrace051g(0,'determinant');
assert.match(t,/dx/);
assert.equal(off.connectionTrace051g(0,'determinant'),t);
assert.equal(off._state051g().stats.traceComputations,1);
assert.equal(off._state051g().stats.traceHits,1);
assert.equal(off.connectionTrace051g(0,'blocks'),'0');
assert.equal(off.scalarPlanned051g(),'0');
assert.equal(off._state051g().stats.ricciTrace,3);
const separated=new K(
 [['1','0','b'],['0','2','0'],['b','0','1']],
 [['A','0','B'],['0','1/2','0'],['B','0','A']],
 {structural051e:{determinant:'d',blocks:[[0,2],[1]]}}
);
assert.equal(separated._plan051g().traceMethod,'blocks');
assert.equal(separated._blockFactors051g().length,2);
assert.equal(separated.connectionTrace051g(0),'0');
const old=off._state051g();
off.geometry={matrix:zero,inverse:zero,c:['x','y']};
assert.notEqual(off._state051g(),old);
assert.equal(off._plan051g().method,'direct');
assert.throws(()=>off._stage051g('x'.repeat(18001),'unit test'),/symbolic budget/);
assert.throws(()=>off.connectionTrace051g(3),/Invalid trace/);
assert.throws(()=>off.ricciPlanned051g(0,0,'invalid'),/mode/);
console.log('PASS 0.51g mock planner: diagonal/direct, offdiagonal/trace, determinant selection, cache hits, metric reset, fail-closed guards');
