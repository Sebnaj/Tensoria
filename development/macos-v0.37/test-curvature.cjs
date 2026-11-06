'use strict';
const assert=require('node:assert/strict');
const {evaluate}=require('./test-harness.cjs');
(async()=>{
 let r=await evaluate(['loadmetric(minkowskicart);','riccisquared();','weylsquared();','checkcontractedbianchi();']);
 assert.equal(r[1],'0');assert.equal(r[2],'0');assert.match(r[3],/verified/);
 r=await evaluate(['loadmetric(sphere2);','riccisquared();','scalar();','checkcontractedbianchi();']);
 assert.equal(r[1],'2');assert.equal(r[2],'2');assert.match(r[3],/verified/);
 r=await evaluate(['loadmetric(schwarzschild);','verifyzero(weylsquared()-48*M^2/r^6);'],{seconds:120});
 assert.match(r[1],/^Verified:/,'Schwarzschild Weyl squared should simplify to accepted scalar invariant');
 console.log('PASS checkpoint 02: Minkowski, sphere2 and Schwarzschild curvature identities');
})().catch(e=>{console.error(e);process.exitCode=1;});
