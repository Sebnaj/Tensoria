'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{Worker}=require('node:worker_threads');
const root=path.join(__dirname,'..','dist');
vm.runInThisContext(fs.readFileSync(path.join(root,'portable.js'),'utf8'),{filename:'portable.js'});
const {importTW,exportTW,isMacTW}=TensoriaPortable;
const fixture={formatVersion:1,id:'00000000-0000-4000-8000-000000000001',title:'Original macOS 0.50',symbolicState:null,metricDetails:{name:'sphere2',dimension:2,coordinates:['theta','phi'],matrix:[['1','0'],['0','sin(theta)^2']],diagonal:true,dependencies:[]},cells:[
 {id:'00000000-0000-4000-8000-000000000002',source:'loadmetric(sphere2);',kind:'calculation',results:[],stale:false,collapsed:false},
 {id:'00000000-0000-4000-8000-000000000003',source:'RicciScalar();',kind:'calculation',results:[{id:'00000000-0000-4000-8000-000000000004',input:'RicciScalar();',value:'2',latex:'2',assignment:null,milliseconds:1.2,conditions:[]}],stale:false,collapsed:false},
 {id:'00000000-0000-4000-8000-000000000005',source:'Radio $R=2$ and $$x$$',kind:'text',results:[],stale:false,collapsed:true}
]};
assert.equal(isMacTW(fixture),true);
const imported=importTW(fixture);
assert.equal(imported.cells[2].kind,'text');assert.equal(imported.cells[2].collapsed,true);
assert.equal(imported.importedOutputs[fixture.cells[1].id].results[0].ms,1.2);
assert.equal(imported.importedOutputs[fixture.cells[1].id].stale,true);
const exported=exportTW(imported,new Map(Object.entries(imported.importedOutputs)));
assert.equal(exported.cells[2].source,fixture.cells[2].source);
assert.equal(exported.cells[1].results[0].value,'2');
assert.equal(exported.metricDetails.name,'sphere2');
assert.equal(typeof exported.cells[1].results[0].milliseconds,'number');
assert.equal(exported.symbolicState,null);
assert.equal(isMacTW(exported),true);
console.log('PASS native .tw source-only import/export with saved results, Markdown and metadata');
const harness=String.raw`
const {parentPort,workerData}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=workerData.root;
globalThis.self=globalThis;self.location={href:'file://'+path.join(root,'worker.js')};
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
async function actor(operation){
 const w=new Worker(harness,{eval:true,workerData:{root}}),packets=[];
 try{return await new Promise((resolve,reject)=>{
  let running=false;const timer=setTimeout(()=>reject(Error('Timed out: '+packets.map(x=>x.type))),60000);
  w.on('message',d=>{
   packets.push(d);
   if(['fatal','error','restore-error','config-error'].includes(d.type)){clearTimeout(timer);return reject(Error(d.type+': '+d.message));}
   if(d.type==='ready'&&!running){running=true;w.postMessage(operation);}
   if(d.type==='done'||d.type==='restored'){clearTimeout(timer);resolve(packets);}
  });
  w.on('error',reject);
 });}finally{await w.terminate();}
}
(async()=>{
 const ids=['00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000013'];
 const cells=[{id:ids[0],kind:'calculation',source:'loadmetric(sphere2);'},{id:ids[1],kind:'calculation',source:'RicciScalar();'},{id:ids[2],kind:'text',source:'El escalar es $R=2$.'}];
 const messages=await actor({type:'run',cells,compact:true});
 const done=messages.find(x=>x.type==='done');assert(done.session);assert.equal(messages.filter(x=>x.type==='result').at(-1).results.at(-1).value,'2');
 const outputs=new Map(messages.filter(x=>x.type==='result').map(x=>[cells[x.i].id,{results:x.results}]));
 const browserDoc={title:'From web',cells:cells.map(x=>({...x,label:x.kind==='text'?'Markdown':'Calculation'})),session:done.session};
 const file=exportTW(browserDoc,outputs);assert(file.symbolicState);
 const next=importTW(file);assert(next.session);
 const restored=await actor({type:'restore',session:next.session,cells:next.cells});
 const packet=restored.find(x=>x.type==='restored');assert(packet);
 assert.equal(packet.results[1][0].value,'2');assert.equal(packet.results[0][0].value.includes('Metric defined'),true);
 assert.equal(next.cells[2].source,'El escalar es $R=2$.');
 const round=exportTW(next,new Map(Object.entries(next.importedOutputs||{})));
 assert.equal(round.cells[2].kind,'text');assert.equal(round.cells[1].source,'RicciScalar();');
 console.log('PASS actual WASM session packet web -> native .tw -> web restore -> native .tw');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
