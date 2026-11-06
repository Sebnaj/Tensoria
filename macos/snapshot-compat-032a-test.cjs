'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const roots=['/mnt/data/Tensoria-macOS-v0.31d','/mnt/data/Tensoria-macOS-v0.32a'];
async function engine(root){return new Promise((resolve,reject)=>{
 const proc=spawn(process.execPath,[path.join(root,'TensorWorksheetMac/Resources/Engine/bridge.cjs')]);let buf='',queue=[];
 proc.stderr.on('data',d=>process.stderr.write(d));proc.stdout.on('data',d=>{buf+=d;let pos;while((pos=buf.indexOf('\n'))>=0){const m=JSON.parse(buf.slice(0,pos));buf=buf.slice(pos+1);if(m.type==='ready')resolve({proc,send:q=>new Promise(done=>{queue.push(done);proc.stdin.write(JSON.stringify(q)+'\n')})});else queue.shift()?.(m);}});proc.on('error',reject);
});}
(async()=>{
 const cells=[{id:'a',source:'loadmetric(sphere2);'},{id:'b',source:'R;'}];
 const old=await engine(roots[0]);const run=await old.send({id:'old',type:'runAll',cells});assert.equal(run.ok,true);assert.ok(run.snapshotString);old.proc.kill();
 const now=await engine(roots[1]);const restored=await now.send({id:'new',type:'restore',snapshotString:run.snapshotString});assert.equal(restored.ok,true,'legacy 0.31d snapshot restore failed: '+restored.error);assert.equal(restored.states[1],'ready');now.proc.kill();
 console.log('PASS: v0.31d snapshot restores in v0.32a without recomputation.');
})().catch(e=>{console.error(e);process.exitCode=1});
