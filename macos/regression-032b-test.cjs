'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function engine(){return new Promise((resolve,reject)=>{const p=spawn(process.execPath,[bridge]);let buffer='',wait=[];p.on('error',reject);p.stderr.on('data',d=>process.stderr.write(d));p.stdout.on('data',b=>{buffer+=b;let n;while((n=buffer.indexOf('\n'))>=0){let msg=JSON.parse(buffer.slice(0,n));buffer=buffer.slice(n+1);if(msg.type==='ready')resolve({p,send:r=>new Promise(done=>{wait.push(done);p.stdin.write(JSON.stringify(r)+'\n');})});else if(wait.length)wait.shift()(msg);}})});}
(async()=>{
 let e=await engine();
 const cells=[{id:'a',source:'loadmetric(flrwflat);'},{id:'b',source:'kretschmann();'}];
 let r=await e.send({id:'a',type:'runAll',cells,defaultSimplification:'advanced'});
 assert.equal(r.ok,true,JSON.stringify(r));
 assert.equal(r.metric.matrix[1][1].includes('TWJET'),false,'internal jets in fresh inspector');
 assert.match(r.metric.matrix[1][1],/a\(t\)/,'metric displays arbitrary function');
 assert.match(r.metric.matrix[1][1],/\^2/,'metric displays power');
 let state=JSON.parse(r.snapshotString);assert.equal(state.data.kernel.simplificationLevel,'advanced');
 e.p.kill();e=await engine();
 r=await e.send({id:'b',type:'restore',snapshotString:JSON.stringify(state)});
 assert.equal(r.ok,true,JSON.stringify(r));
 assert.match(r.metric.matrix[2][2],/a\(t\)/,'restored inspector displays functions');
 assert.equal(r.metric.matrix[2][2].includes('TWJET'),false);
 e.p.kill();e=await engine();
 r=await e.send({id:'c',type:'runAll',defaultSimplification:'none',cells:[{id:'a',source:'x := (u+v)^2;'}, {id:'b',source:'expand(x);'}]});
 assert.equal(r.ok,true,JSON.stringify(r));assert.equal(JSON.parse(r.snapshotString).data.kernel.simplificationLevel,'none');
 e.p.kill();e=await engine();
 r=await e.send({id:'d',type:'runAll',defaultSimplification:'advanced',cells:[{id:'a',source:'simplification(none);'}, {id:'b',source:'x := 1;'}]});
 assert.equal(r.ok,true);assert.equal(JSON.parse(r.snapshotString).data.kernel.simplificationLevel,'none','explicit override');
 e.p.kill();
 console.log('PASS v0.32b: printed metric jets, saved snapshot restoration, preferences default, explicit override');
})().catch(e=>{console.error(e);process.exitCode=1;});
