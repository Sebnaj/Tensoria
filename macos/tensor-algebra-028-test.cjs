'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(source){return new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[bridge]);let buffer='';let timer=setTimeout(()=>{child.kill();reject(Error('timeout'))},90000);
 child.stdout.on('data',d=>{buffer+=d;let n;while((n=buffer.indexOf('\n'))>=0){const v=JSON.parse(buffer.slice(0,n));buffer=buffer.slice(n+1);if(v.type==='ready')child.stdin.write(JSON.stringify({id:'one',type:'runAll',cells:[{id:'1',source}]})+'\n');if(v.id==='one'){clearTimeout(timer);child.kill();resolve(v.outputs[0])}}});child.on('error',reject);
});}
(async()=>{
 let r=await run('dim := 2; coord := (x,y); T{^a ^b} := [[0,2],[-2,0]]; checkantisymmetry(T,1,2); T{^2 ^1};');assert.ok(!r.error,r.error);assert.equal(r.results.at(-1).value,'-2');console.log('PASS checked antisymmetry and component sign');
 r=await run('dim := 2; coord := (x,y); T{^a ^b} := [[0,2],[-2,0]]; checkantisymmetry(T,1,2); T{^1 ^1};');assert.ok(!r.error,r.error);assert.equal(r.results.at(-1).value,'0');console.log('PASS checked antisymmetric diagonal component vanishes');
 r=await run('dim := 2; coord := (x,y); T{^a _b} := [[1,2],[3,4]]; V{^a} := [1,2]; W{^a _b} := [[2,0],[0,2]]; U{^a} := [3,4]; S{^a ^c} := tensorproduct(T{^a _b}*V{^b},W{^c _b}*U{^b});');assert.ok(!r.error,r.error);console.log('PASS independent dummy scope product',r.results.at(-1).value);
 r=await run('dim := 2; coord := (x,y); T{^a _b} := [[1,2],[3,4]]; V{^a} := [1,2]; W{^a _b} := [[2,0],[0,2]]; U{^a} := [3,4]; S{^a ^c} := T{^a _b}*V{^b}*W{^c _b}*U{^b};');assert.match(r.error,/more than twice/);console.log('PASS unscoped triple-use still rejected');
})().catch(e=>{console.error(e);process.exitCode=1});
