'use strict';
const assert=require('node:assert/strict'),{evaluate}=require('./test-harness.cjs');
const {build}=require('./build.cjs');
(async()=>{
 build();
 const expressions=[
  'normal((x^2-1)/(x-1));',
  'cancel((x^2-1)/(x-1));',
  'normal(a*x+a*y+a*z+a*w);',
  'normal(a*x+a*y+a*z+a*w+a*q);',
  'normal(2*x+2*y+2*z+2*w);',
  'normal((a*x+a*y)/(x+y));',
  'normal((x*y+x*z)/(y+z));',
  'normal((x^2-y^2)/(x-y));',
  'simplification(advanced);',
  'simplify(sin(t)^2+cos(t)^2);',
  'normal((x^2-1)/(x-1));'
 ];
 const old=await evaluate(expressions,{baseline:true});
 const next=await evaluate(expressions);
 assert.equal(old.outputs.length,expressions.length,'Baseline must execute all expressions');
 assert.equal(next.outputs.length,expressions.length,'Preview must execute all expressions');
 assert.ok(old.outputs.every(x=>!x.error),JSON.stringify(old.outputs));
 assert.ok(next.outputs.every(x=>!x.error),JSON.stringify(next.outputs));
 // Preserve established exact results. New outputs may be shorter but
 // are never accepted if they differ from the frozen engine algebraically.
 let improvements=0;
 for(let i=0;i<expressions.length;i++){
  const before=old.outputs[i].results.at(-1)?.value;
  const after=next.outputs[i].results.at(-1)?.value;
  if(before===after)continue;
  // First two commands establish a comparison context with no hidden state.
  const probe=await evaluate(['simplification(advanced);',
   'simplify(('+after+')-('+before+'));']);
  assert.equal(probe.outputs[1]?.results?.at(-1)?.value,'0','Discrepancy: '+expressions[i]);
  assert.ok(after.length<before.length,'Optimization should shorten result: '+expressions[i]);
  improvements++;
  console.log('Improved: '+expressions[i]+' ['+before.length+' to '+after.length+' characters]');
 }
 assert.ok(improvements>=2,'Expected demonstrated common-factor reductions');
 console.log('Observed shorter equivalent outputs: '+improvements+' / '+expressions.length);
 const conditions=await evaluate(['cancel((x^2-1)/(x-1));']);
 assert.ok(conditions.outputs[0].results[0].conditions?.length>0,'Excluded denominator must be preserved');
 const failure=await evaluate(['normal(1/(x-x));','2+2;']);
 assert.equal(failure.outputs.length,1,'Failure must stop Execute All');
 assert.ok(failure.outputs[0].error,'Expected denominator error');
 console.log('PASS v0.38 CP01: base equivalence, bounded optimization, denominator conditions, stop-on-error');
})().catch(e=>{console.error(e);process.exitCode=1});
