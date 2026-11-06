'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function evaluate(command){
 return await new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,[bridge]);let buffer='';let timeout=setTimeout(()=>{child.kill();reject(Error('timeout: '+command));},15000);
   child.stderr.on('data',d=>process.stderr.write(d));
   child.stdout.on('data',chunk=>{
     buffer+=chunk;let cut;
     while((cut=buffer.indexOf('\n'))>=0){
       const msg=JSON.parse(buffer.slice(0,cut));buffer=buffer.slice(cut+1);
       if(msg.type==='ready')child.stdin.write(JSON.stringify({id:'test',type:'runAll',cells:[{id:'c1',source:command}]})+'\n');
       else if(msg.id==='test'){clearTimeout(timeout);child.kill();resolve(msg.outputs?.[0]?.error??msg.outputs?.[0]?.results?.at(-1)?.value??msg.error??'unknown');}
     }
   });child.once('error',reject);
 });
}
const definitions='dim := 2;\ncoord := (t,r);\nT{^a _b} := [[1,2],[3,4]];\nW{^a _b} := [[5,6],[7,8]];\nV{^a} := [1,2];\nU{_b} := [3,4];\n';
(async()=>{
 const cases=[
   ['valid sum', 'S{^a _b} := T{^a _b} + W{^a _b};', /S\{|\[\[/],
   ['rank mismatch', 'S{^a _b} := T{^a _b} + V{^a};', /rank mismatch.*rank 2.*rank 1/],
   ['free index mismatch', 'S{^a _b} := T{^a _b} + W{^a _c};', /index mismatch/],
   ['variance mismatch', 'S{^a _b} := T{^a _b} + W{_a _b};', /index mismatch/],
   ['scalar + tensor', 'T{^a _b} + 1;', /rank mismatch/],
   ['valid contraction', 'Y{^a} := T{^a _b}*V{^b};', /Y\{|\[/],
   ['triple dummy', 'T{^a _b}*V{^b}*U{_b};', /more than twice/],
   ['same-variance dummy', 'T{^a _b}*U{_b};', /once upper and once lower/],
   ['indices not functions', 'difalias(z,a);\nS{^a _b} := T{^a _b}+W{^a _b};', /S\{|\[\[/]
 ];
 for(const [name,statement,pattern] of cases){
  const source=name==='indices not functions' ? definitions.replace('coord := (t,r);', 'coord := (t,r);\ndifalias(z,a);') + 'S{^a _b} := T{^a _b}+W{^a _b};' : definitions+statement;
  const result=await evaluate(source);
  assert.match(String(result),pattern,`${name}: ${result}`);
  console.log('PASS',name,':',String(result).slice(0,145));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
