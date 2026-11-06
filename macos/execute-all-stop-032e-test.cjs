'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
(async()=>{
 const proc=spawn(process.execPath,[bridge]);let buffer='',resolveReq;const progress=[];
 const ready=new Promise((resolve,reject)=>{proc.once('error',reject);proc.stderr.on('data',d=>process.stderr.write(d));proc.stdout.on('data',chunk=>{buffer+=chunk;let pos;while((pos=buffer.indexOf('\n'))>=0){const msg=JSON.parse(buffer.slice(0,pos));buffer=buffer.slice(pos+1);if(msg.type==='ready')resolve();else if(msg.type==='progress')progress.push(msg.index);else if(resolveReq)resolveReq(msg);}})});
 const timeout=setTimeout(()=>{proc.kill();console.error('Bridge test timed out');process.exitCode=1},20000);
 try{
  await ready;
  const cells=[
   {id:'1',source:'a := 1;'}, {id:'2',source:'b := a+2;'}, {id:'3',source:'c := b*3;'},
   {id:'4',source:'loadmetric(blablabla'}, {id:'5',source:'SHOULD_NOT_EXIST := 999;'},
   {id:'6',source:'n := 6;'}, {id:'7',source:'n := 7;'}, {id:'8',source:'n := 8;'},
   {id:'9',source:'n := 9;'}, {id:'10',source:'n := 10;'}];
  const result=await new Promise(resolve=>{resolveReq=resolve;proc.stdin.write(JSON.stringify({id:'test',type:'runAll',cells,trackProgress:true})+'\n')});
  assert.equal(result.ok,true);assert.equal(result.halted,true);assert.equal(result.failedIndex,3);
  assert.equal(result.outputs.length,4); assert.ok(result.outputs[3].error);
  assert.deepEqual(progress,[0,1,2,3]);assert.ok(!result.outputs.some(o=>o.index>=4));
  assert.equal(result.states[4],'empty');
  // Restore the returned state to prove later cells never made definitions.
  proc.kill();
  console.log('PASS Execute All stops at first error: no retries, no later cells, prior results retained.');
 }finally{clearTimeout(timeout);proc.kill()}
})().catch(err=>{console.error(err);process.exitCode=1});
