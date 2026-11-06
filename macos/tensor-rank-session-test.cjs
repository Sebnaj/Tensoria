'use strict';
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function invoke(request){return new Promise((resolve,reject)=>{
 const cp=spawn(process.execPath,[bridge]);let buffer='';const timer=setTimeout(()=>{cp.kill();reject(new Error('Timed out'));},30000);
 cp.stderr.on('data',d=>process.stderr.write(d));
 cp.stdout.on('data',part=>{
  buffer+=part.toString();let pos;
  while((pos=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,pos);buffer=buffer.slice(pos+1);const msg=JSON.parse(line);
   if(msg.type==='ready')cp.stdin.write(JSON.stringify(request)+'\n');
   if(msg.id===request.id){clearTimeout(timer);cp.kill();resolve(msg);}
  }
 });cp.on('error',reject);
});}
(async()=>{
 const cells=[
  {id:'1',source:'dim := 2; coord := (x,y);'},
  {id:'2',source:'V{^a} := [2,3];'},
  {id:'3',source:'P{^a ^b ^c ^d ^e ^f} := V{^a}*V{^b}*V{^c}*V{^d}*V{^e}*V{^f};'},
  {id:'4',source:'P{^1 ^1 ^1 ^1 ^2 ^2};'},
  {id:'5',source:'Q{^a ^b ^c ^d ^e ^f} := P{(^a ^b | ^c ^d ^e ^f |)};'},
  {id:'6',source:'Q{^1 ^1 ^1 ^1 ^2 ^2};'}
 ];
 const initial=await invoke({id:'initial',type:'runAll',cells});
 assert.ok(initial.ok,initial.error);
 assert.ok(initial.outputs.every(x=>!x.error),JSON.stringify(initial.outputs.filter(x=>x.error)));
 assert.equal(initial.outputs[3].results.at(-1).value,'144');
 assert.equal(initial.outputs[5].results.at(-1).value,'144');
 const appended=[...cells,{id:'7',source:'P{^1 ^2 ^1 ^1 ^2 ^2};'}];
 const restored=await invoke({id:'restored',type:'runCell',cells:appended,index:6,snapshotString:initial.snapshotString});
 assert.ok(restored.ok,restored.error);
 assert.ok(!restored.outputs[0].error,restored.outputs[0].error);
 assert.equal(restored.outputs[0].results.at(-1).value,'216');
 console.log('PASS: rank-6 lazy expression persists across saved/restored kernel sessions without rebuilding definitions.');
 const zero=await invoke({id:'zero',type:'runAll',cells:[{id:'a',source:'dim := 2; coord := (x,y);'},{id:'b',source:'V{^a}:=[2,3];'},{id:'c',source:'P{^a ^b ^c ^d ^e ^f} := V{^a}*V{^b}*V{^c}*V{^d}*V{^e}*V{^f};'},{id:'d',source:'A{^a ^b ^c ^d ^e ^f} := P{[^a ^b ^c ^d ^e ^f]};'},{id:'e',source:'A{^1 ^1 ^1 ^1 ^1 ^1};'}]});
 assert.ok(zero.ok&&zero.outputs.every(x=>!x.error),JSON.stringify(zero.outputs));
 assert.equal(zero.outputs[4].results.at(-1).value,'0');
 console.log('PASS: antisymmetrization of 6 indices in 2 dimensions vanishes without permutation expansion.');
})().catch(err=>{console.error(err);process.exitCode=1;});
