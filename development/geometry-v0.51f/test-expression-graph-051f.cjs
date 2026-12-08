'use strict';
/* Fast offline/CI-independent unit tests using fake CAS responses.
 * These assert expression-graph invariants and that the new geometric path
 * doesn't invoke global norm()/expand(). They do NOT certify GR mathematics.
 */
const assert=require('node:assert/strict');
const path=require('node:path');
let normCalls=0,backendDerivatives=0,jetDerivatives=0;
class MockKernel {
 constructor(){
  this.dimension=2;
  this.geometry={
   c:['x','y'],
   matrix:[['x','0'],['0','1']],
   inverse:[['1/x','0'],['0','1']]
  };
 }
 _zero(x){return x==='0';}
 norm(){normCalls++;throw Error('Global norm(expand) was called.');}
 call(operation,expression,coord){
  if(operation==='differentiate'){
   backendDerivatives++;
   return expression==='x'&&coord==='x'?'1':'0';
  }
  if(operation==='factor'||operation==='simplify')return String(expression);
  throw Error('Unexpected CAS operation: '+operation);
 }
 derivative(value){jetDerivatives++;return value==='TWJET0'?'JET_DERIV':'0';}
 metricData(){return this.geometry.matrix;}
 eval(x){return x;}
}
globalThis.TensorKernel=MockKernel;
require(path.join(__dirname,'geometry-051f-experimental.js'));
const k=new globalThis.TensorKernel();
const graph=k._graph051f();
assert.equal(graph.sum([['P',1],['P',-1]]),'0');
assert.equal(graph.sum([['P',1],['P',1]]),'(2)*(P)');
assert.equal(graph.prod('X','0','Y'),'0');
assert.equal(graph.prod('1','X'),'X');
const x=graph.prod('A','B'),y=graph.prod('A','C');
assert.equal(graph.sum([[x,1],[y,1]]),'(A)*((B)+(C))');
const gamma=k.gamma051f(0,0,0);
assert.match(gamma,/1\/x/);
const calls=backendDerivatives;
assert.equal(k.gamma051f(0,0,0),gamma);
assert.equal(backendDerivatives,calls,'Repeated Christoffel must hit cache');
assert.equal(k.gamma051f(0,1,1),'0');
assert.equal(k._diff051f('TWJET0','x'),'JET_DERIV');
assert.equal(jetDerivatives,1,'Arbitrary-function chain rule must use legacy derivative');
assert.equal(normCalls,0,'Factored geometry must not use mandatory norm-expand');
assert.match(k.stats051f(),/derivativeHits=\d+/);
assert.throws(()=>k._compact051f('x'.repeat(25000),'test'),/intermediate budget/);
// Changing geometry invalidates caches because the key is the metric object.
const oldStore=k._store051f();
k.geometry={
 c:['x','y'],matrix:[['1','0'],['0','1']],
 inverse:[['1','0'],['0','1']]
};
assert.notEqual(k._store051f(),oldStore,'Metric redefinition must discard geometry-local cache');
assert.equal(k.gamma051f(0,0,0),'0');
console.log('PASS 0.51f mock: exact structural factor/cancel, cached derivatives, jet fallback, no norm(expand), bounded input, metric invalidation');
