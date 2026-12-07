'use strict';
// Exercise real browser Worker with real WASM, simulated through node:worker_threads.
const {Worker}=require('node:worker_threads'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'..','dist');
const script=String.raw`
const {parentPort,workerData}=require('node:worker_threads');
const fs=require('fs'),vm=require('vm'),path=require('path');const root=workerData;
self=globalThis;self.location={href:'file://'+path.join(root,'worker.js')};
postMessage=message=>parentPort.postMessage(message);
importScripts=(...paths)=>{for(const file of paths){
 vm.runInThisContext(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});
 if(file==='vendor/symengine.js'){
 const original=globalThis.SymEngineModule;
 globalThis.SymEngineModule=options=>original({...options,wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
 }
}};
vm.runInThisContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),{filename:'worker.js'});
parentPort.on('message',data=>onmessage({data}));
`;
(async()=>{const w=new Worker(script,{eval:true,workerData:dir});let passed=0;const seen=[];
 w.on('message',m=>seen.push(m));
 async function request(type,message){return await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('Worker '+type+' timeout')),10000);
  const listener=m=>{if(m.type==='fatal'){clearTimeout(timeout);w.off('message',listener);reject(Error(m.message));return;}
   if(m.type!==type)return;
   clearTimeout(timeout);w.off('message',listener);resolve(m);};
  w.on('message',listener);if(message)w.postMessage(message);
 });}
 try{
  const ready=await request('ready');assert(ready.engine.includes('0.51'));passed++;
  const simple={name:'customtest',label:'Test metric',coordinates:['x','y'],metric:'[1,1]',dependencies:[]};
  const round={...simple,metric:'[1,sin(x)^2]'};
  await request('presets-saved',{type:'presets',presets:[simple],cells:[]});passed++;
  let result=await request('done',{type:'run',cells:[{id:'a',source:'loadmetric(customtest);'},{id:'b',source:'RicciScalar();'}],presets:[simple]});
  const initial=seen.filter(m=>m.type==='result').at(-1);assert.equal(initial.results.at(-1).value,'0');passed++;
  const changed=await request('presets-replaced',{type:'replace-preset',updatedName:'customtest',presets:[round],cells:[{id:'a',source:'loadmetric(customtest);'},{id:'b',source:'RicciScalar();'}]});
  assert(changed.states.every(x=>x==='empty'));passed++;
  await request('done',{type:'run',cells:[{id:'a',source:'loadmetric(customtest);'},{id:'b',source:'RicciScalar();'}],presets:[round]});
  const curvature=seen.filter(m=>m.type==='result').at(-1);assert.equal(curvature.results.at(-1).value,'2');passed++;
  const rejectBuiltin=await request('config-error',{type:'replace-preset',updatedName:'sphere2',presets:[{...simple,name:'sphere2'}],cells:[]});
  assert.match(rejectBuiltin.message,/Built-in/);passed++;
  const rejectMatrix=await request('config-error',{type:'replace-preset',updatedName:'customtest',presets:[{...simple,metric:'[[1,x],[0,1]]'}],cells:[]});
  assert.match(rejectMatrix.message,/symmetric|symmetr|metric/i);passed++;
  console.log(`PASS 0.51b Worker workflow: ${passed} checks; custom metric replacement, curvature invalidation, invalid input rejected.`);
 }finally{await w.terminate();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
