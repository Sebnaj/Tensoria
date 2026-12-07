'use strict';
/* Regression tests for the generated v0.50 browser distribution.
   Browser Worker is run in a Node worker_threads sandbox with the genuine
   WebAssembly bytes, loading the same importScripts list as the browser. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const out=path.join(__dirname,'..','dist'); const manifest=require(out+'/engine-manifest-050.json'); const order=manifest.bridgeOrder; const engine=out;
for(const file of ['worker.js','app.js','markdown-050.js','metrics-builtin-041.js',...order.map(x=>x+'.js')]){
 new vm.Script(fs.readFileSync(path.join(out,file),'utf8'),{filename:file});
}
const html=fs.readFileSync(path.join(out,'index.html'),'utf8');
for(const s of ['WEB · 0.51c DEV','metrics-builtin-041.js','markdown-050.js','metricAssociated'])assert.ok(html.includes(s),'Missing UI element: '+s);
assert.ok(!html.includes('macOS v0.36'),'Old engine identity in page');
assert.ok(fs.readFileSync(path.join(out,'worker.js'),'utf8').includes('engine-046rc3.js'),'Missing the associated-equation engine');
for(const f of ['symengine.wasm','symengine.js'])assert.deepEqual(fs.readFileSync(path.join(out,'vendor',f)),fs.readFileSync(path.join(engine,'vendor',f)));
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
async function scenario(name,sources,predicate){
 const worker=new Worker(harness,{eval:true,workerData:{directory:out}});
 const messages=[];let timer;
 try{
  const result=await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error(name+' timed out; messages: '+messages.map(x=>x.type).join(','))),45000);
   worker.on('error',reject);worker.on('exit',code=>{if(code!==0)reject(Error('Browser Worker exited '+code));});
   worker.on('message',d=>{
    messages.push(d);
    if(d.type==='fatal'||d.type==='error'||d.type==='restore-error')return reject(Error(name+': '+d.message));
    if(d.type==='ready'){
     assert.match(d.engine,/v0.51/);
     assert.ok(d.presets.some(p=>p.name==='kerr'),'Kerr missing from 0.50 built-in list');
     worker.postMessage({type:'run',cells:sources.map((source,i)=>({id:'cell-'+i,kind:'calculation',source})),compact:true});
    }
    if(d.type==='done')resolve(messages.filter(x=>x.type==='result'));
   });
  });
  const last=result.at(-1)?.results?.at(-1);
  assert.ok(last, name+': no mathematical result');
  assert.ok(predicate(last,result),name+': unexpected output '+JSON.stringify(last).slice(0,1000));
  console.log('PASS '+name+': '+String(last.value).slice(0,110).replace(/\n/g,' '));
 }finally{clearTimeout(timer);await worker.terminate();}
}
(async()=>{
 await scenario('Sphere Ricci scalar',['loadmetric(sphere2);','RicciScalar();'],r=>String(r.value).trim()==='2');
 await scenario('Minkowski vacuum equations',['loadmetric(minkowskicart);','fieldequations(Einstein,0);'],r=>String(r.value).trim()==='[]');
 await scenario('Kerr associated definitions',['loadmetric(kerr);'],r=>String(r.value).includes('eqSigma')&&String(r.value).includes('ds^2'));
 await scenario('Coordinate named Christoffel',['loadmetric(sphere2);','christoffel(phi,theta,phi);'],r=>String(r.value).includes('theta'));
 console.log('PASS Tensoria Web 0.51c: browser Web Worker with native WASM and symbolic engine.');
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
