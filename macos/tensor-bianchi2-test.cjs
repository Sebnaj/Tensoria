'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(source, timeout=90000){return new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[bridge]);let buffer='';
 const timer=setTimeout(()=>{child.kill();reject(Error('timeout: '+source))},timeout);
 child.stdout.on('data',data=>{buffer+=data;let n;while((n=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,n);buffer=buffer.slice(n+1);const o=JSON.parse(line);if(o.type==='ready')child.stdin.write(JSON.stringify({id:'q',type:'runAll',cells:[{id:'a',source}]})+'\n');if(o.id==='q'){clearTimeout(timer);child.kill();resolve(o.outputs[0]);}}});child.on('error',reject);
});}
(async()=>{
 let r=await run('dim := 2; coord := (x,y); metric([1,1]); checkbianchi2();');assert.ok(!r.error,r.error);assert.match(r.results.at(-1).value,/Second differential Bianchi identity verified/);console.log('PASS second Bianchi flat');
 r=await run('dim := 2; coord := (r,theta); metric([1,sin(r)^2]); checkbianchi2();');assert.ok(!r.error,r.error);console.log('PASS second Bianchi curved 2D');
 r=await run('dim := 4; coord := (t,r,theta,phi); metric([-1,1,1,1]); checkbianchi2();');assert.match(r.error,/needs 1024 component positions/);console.log('PASS guard against expensive 4D full check');
 r=await run('dim := 2; coord := (x,y); metric([1,1]); checkbianchi2(0);');assert.match(r.error,/maxPositions/);console.log('PASS limits');
})().catch(e=>{console.error(e);process.exitCode=1});
