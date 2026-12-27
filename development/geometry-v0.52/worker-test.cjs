'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const out=path.resolve(__dirname,'../../web/dist');
const harness=String.raw`
const {parentPort,workerData}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=workerData.directory;
globalThis.self=globalThis;
self.location={href:'file://'+path.join(root,'worker.js')};
globalThis.postMessage=x=>parentPort.postMessage(x);
globalThis.importScripts=(...files)=>{
 for(const name of files){
  vm.runInThisContext(fs.readFileSync(path.join(root,name),'utf8'),{filename:name});
  if(name==='vendor/symengine.js'){
   const real=globalThis.SymEngineModule;
   globalThis.SymEngineModule=options=>real({...options,wasmBinary:fs.readFileSync(path.join(root,'vendor','symengine.wasm'))});
  }
 }
};
vm.runInThisContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),{filename:'worker.js'});
parentPort.on('message',data=>onmessage({data}));
`;

const cells=['loadmetric(kerr);','RicciScalar();','ricci(1,1);','riemann(1,2,1,2);','Ricci{_i _j};','Riemann{_i _j _k _l};','loadmetric(sphere2);','RicciScalar();'].map((source,i)=>({source,id:'c'+i,kind:'calculation'}));
const w=new Worker(harness,{eval:true,workerData:{directory:out}});
const timer=setTimeout(()=>{w.terminate();throw Error('Timeout')},90000);
const result=[];
w.on('message',m=>{
 if(m.type==='ready')w.postMessage({type:'run',cells,compact:true});
 if(['error','fatal','restore-error'].includes(m.type))throw Error(m.message);
 if(m.type==='result')result[m.i]=String(m.results.at(-1).value).trim();
 if(m.type==='done'){
   clearTimeout(timer);w.terminate();
   assert.equal(result[1],'0');assert.equal(result[2],'0');assert.match(result[3],/M/);
   assert(result[4]);assert.match(result[5],/M/);assert.equal(result[7],'2');
   console.log('PASS full Web worker');
 }
});
