'use strict';
// Unified 0.39 acceptance tests. Fail closed: never accept a regression silently.
const assert = require('node:assert/strict');
const { evaluate } = require('../macos-v0.38/test-harness.cjs');
const { build } = require('../macos-v0.38/build.cjs');
(async () => {
  build();
  const algebra = [
    'simplification(advanced);',
    'normal((x^2-1)/(x-1));',
    'cancel((x^2-1)/(x-1));',
    'simplify(sin(t)^2+cos(t)^2);',
    'normal((a*x+a*y)/(x+y));'
  ];
  const baseline = await evaluate(algebra, {baseline:true});
  const current = await evaluate(algebra);
  assert.equal(current.outputs.length,algebra.length,'All algebra cells must execute');
  assert.ok(current.outputs.every(x=>!x.error),'Algebra regression: '+JSON.stringify(current.outputs));
  assert.ok(baseline.outputs.every(x=>!x.error),'Baseline algebra invalid');
  for(let i=0;i<algebra.length;i++){
    const a=baseline.outputs[i].results?.at(-1)?.value;
    const b=current.outputs[i].results?.at(-1)?.value;
    if(a===b)continue;
    const proof=await evaluate(['simplification(advanced);','simplify(('+a+')-('+b+'));']);
    assert.equal(proof.outputs[1]?.results?.at(-1)?.value,'0','Algebra changed without exact equivalence: '+algebra[i]);
  }
  const cancel=await evaluate(['cancel((x^2-1)/(x-1));']);
  assert.ok(cancel.outputs[0].results?.[0]?.conditions?.length,'Cancellation must retain domain exclusions');
  const stop=await evaluate(['2+2;','normal(1/(x-x));','3+3;']);
  assert.equal(stop.halted,true,'Run All must report halt');
  assert.equal(stop.failedIndex,1,'Run All must stop on first error');
  assert.equal(stop.outputs.length,2,'No cells after error may run');
  assert.ok(stop.outputs[0].results?.length,'Successful preceding cell must remain available');
  assert.ok(stop.outputs[1].error,'Failed cell must report a diagnostic');
  assert.ok(typeof stop.snapshotString==='string'&&stop.snapshotString.length>0,'Must preserve a restorable state');
  console.log('PASS v0.39 initial unified regressions: algebra equivalence, domain, stop-on-error, preserved state');
})().catch(e=>{console.error(e);process.exitCode=1;});
