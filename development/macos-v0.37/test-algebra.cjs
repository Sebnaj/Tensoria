'use strict';
const assert=require('node:assert/strict');
const {evaluate}=require('./test-harness.cjs');
(async()=>{
 const out=await evaluate([
  'metric([t,x],[-1,1]);',
  'verifyzero((x^2-1)/(x-1)-(x+1));',
  'verifyequivalent((t+1)^2,t^2+2*t+1);',
  'verifyequivalent(t,t+1);',
  'verifyzero(1,2);'
 ]);
 assert.match(out[1],/^Verified:/);
 assert.match(out[2],/^Verified:/);
 assert.match(out[3],/^Not verified/);
 assert.match(out.errors[4],/expects 1 scalar argument/);
 console.log('PASS macOS v0.37 checkpoint 01: bounded rational verification');
})().catch(e=>{console.error(e);process.exitCode=1;});
