'use strict';
const assert=require('assert');
const cp=require('child_process');
const path=require('path');
const readline=require('readline');
const bridge=cp.spawn('node',['bridge.cjs'],{cwd:path.join(__dirname,'TensorWorksheetMac','Resources','Engine'),stdio:['pipe','pipe','pipe']});
let counter=0,pending=new Map();
const rl=readline.createInterface({input:bridge.stdout});
rl.on('line',line=>{
 const msg=JSON.parse(line);
 if(msg.type==='ready')return;
 const p=pending.get(msg.id);if(!p)return;
 pending.delete(msg.id);p.resolve(msg);
});
function ask(type,params={}){const id='sci-'+(++counter);return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});bridge.stdin.write(JSON.stringify({id,type,...params})+'\n');});}
(async()=>{
 const cells=[{id:'metric',kind:'calculation',source:'loadmetric(sphere2);'},{id:'scalar',kind:'calculation',source:'scalar();'}];
 const run=await ask('runAll',{cells});assert(run.ok,run.error);assert.equal(run.inspection.dimension,2);
 const packet=run.snapshotString;assert(packet);
 const read=await ask('inspect',{snapshotString:packet});assert(read.ok);assert.equal(read.inspection.performance.evaluatedCells,2);
 const good=await ask('verify',{snapshotString:packet,left:'Ricci{_a _b}',right:'g{_a _b}'});assert(good.ok,good.error);assert.equal(good.verification.verified,true);assert.equal(good.verification.tested,4);
 const bad=await ask('verify',{snapshotString:packet,left:'scalar()',right:'3'});assert(bad.ok,bad.error);assert.equal(bad.verification.verified,false);assert(bad.verification.failures.some(x=>x.residual!=='0'));
 const wrong=await ask('verify',{snapshotString:packet,left:'Ricci{_a _b}',right:'scalar()'});assert.equal(wrong.ok,false);assert.match(wrong.error,/different tensor ranks/);
 const restored=await ask('restore',{snapshotString:packet});assert(restored.ok);assert.equal(restored.snapshotString,packet,'verification must not mutate the existing saved state');
 console.log('PASS scientific inspection, real performance, tensor equality, residual reports, invalid rank, isolated verification and persistent session');
 bridge.kill();
})().catch(error=>{console.error(error);bridge.kill();process.exitCode=1;});
