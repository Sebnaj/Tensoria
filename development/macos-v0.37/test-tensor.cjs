'use strict';
const assert=require('node:assert/strict');
const {evaluate}=require('./test-harness.cjs');
(async()=>{
 let r=await evaluate([
  'metric([t,x],[-1,1]);',
  'geodesics();',
  'checkkilling([1,0]);',
  'liederivative([1,0],t^2+x);',
  'paralleltransport([1,0],[t,x]);',
  'geodesicdeviation([1,0],[0,1]);'
 ]);
 assert.match(r[1],/acc_t/);assert.match(r[1],/acc_x/);
 assert.match(r[2],/verified/i);
 assert.equal(r[3],'2*t');
 assert.match(r[5],/^\[0,\s*0\]$/);
 r=await evaluate(['loadmetric(schwarzschild);','checkkilling([1,0,0,0]);','checkkilling([0,0,0,1]);'],{seconds:120});
 assert.match(r[1],/verified/i);assert.match(r[2],/verified/i);
 console.log('PASS checkpoint 03: GR dynamics and Killing regression');
})().catch(e=>{console.error(e);process.exitCode=1;});
