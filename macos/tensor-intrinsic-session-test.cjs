'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function roundtrip(){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[bridge]);let buf='',snapshot,step=0;const timer=setTimeout(()=>{child.kill();reject(Error('timeout'));},100000);
  child.stdout.on('data',chunk=>{buf+=chunk;let idx;while((idx=buf.indexOf('\n'))>=0){const row=JSON.parse(buf.slice(0,idx));buf=buf.slice(idx+1);
   if(row.type==='ready')child.stdin.write(JSON.stringify({id:'a',type:'runAll',cells:[{id:'c',source:'dim := 2; coord := (x,y); metric([2,3]); T{_a _b} := [[1,2],[2,3]]; checksymmetry(T,1,2);'}]})+'\n');
   else if(row.id==='a'){assert.ok(!row.outputs[0].error,row.outputs[0].error);snapshot=row.snapshotString;child.stdin.write(JSON.stringify({id:'b',type:'restore',snapshotString:snapshot})+'\n');}
   else if(row.id==='b'){assert.ok(row.ok,row.error);child.stdin.write(JSON.stringify({id:'c',type:'runCell',index:1,cells:[{id:'c',source:'dim := 2; coord := (x,y); metric([2,3]); T{_a _b} := [[1,2],[2,3]]; checksymmetry(T,1,2);'},{id:'d',source:'T{^a ^b};'}]})+'\n');}
   else if(row.id==='c'){assert.ok(!row.outputs[0].error,row.outputs[0].error);clearTimeout(timer);child.kill();resolve(row.outputs[0]);}
  }});child.on('error',reject);
 });
}
roundtrip().then(o=>console.log('PASS checked symmetry and component data restored, raise two indices on access:',o.results?.at(-1)?.value)).catch(e=>{console.error(e);process.exitCode=1;});
