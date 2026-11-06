'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const dist=path.join(__dirname,'dist');let results=[],readyResolve;
global.self={location:{href:'http://127.0.0.1:8765/worker.js'}};global.postMessage=x=>{results.push(x);if(x.type==='ready')readyResolve?.()};
global.importScripts=(...names)=>{for(const name of names){vm.runInThisContext(fs.readFileSync(path.join(dist,name),'utf8'),{filename:name});if(name==='vendor/symengine.js') {const init=global.SymEngineModule;global.SymEngineModule=(options)=>init({...options,wasmBinary:fs.readFileSync(path.join(dist,'vendor/symengine.wasm'))});}}};
vm.runInThisContext(fs.readFileSync(path.join(dist,'worker.js'),'utf8'),{filename:'worker.js'});
const awaitReady=new Promise(resolve=>readyResolve=resolve);
(async()=>{
 await awaitReady;
 const cells=['metric([t,x],[-1,1]);','geodesics();','checkkilling([1,0]);','liederivative([1,0],t^2+x);','assume(y,positive);','simplify(sqrt(y^2));'].map((source,i)=>({id:i.toString(16).padStart(32,'0'),source}));
 async function call(payload){results=[];await onmessage({data:payload});return results;}
 let r=await call({type:'run',cells,presets:[]});assert.equal(r.at(-1).type,'done');assert.equal(r.filter(x=>x.type==='result').length,6);assert.equal(r.find(x=>x.type==='result'&&x.i===1).results.at(-1).value,'[acc_t = 0, acc_x = 0]');console.log('Worker executes full macOS v0.36 engine');
 r=await call({type:'save',cells,presets:[]});assert.equal(r.at(-1).type,'saved');const checkpoint=r.at(-1).session;
 const broken=[...cells.slice(0,2),{id:'f'.repeat(32),source:'loadmetric(blablabla'}, {id:'e'.repeat(32),source:'z:=100;'}];
 r=await call({type:'run',cells:broken,presets:[]});assert.equal(r.at(-1).type,'error');assert.equal(r.at(-1).i,2);assert.equal(r.filter(x=>x.type==='result').length,2);console.log('Worker stops at first error and preserves later cells');
 r=await call({type:'restore',session:checkpoint,cells,presets:[]});assert.equal(r.at(-1).type,'restored');console.log('Worker restores macOS kernel snapshot');
 // Register a metric from the worksheet and pass it into another worksheet.
 const metricCells=[{id:'1'.repeat(32),source:'metric([t,x],[-1,1]);'}, {id:'2'.repeat(32),source:'savemetric(plano2);'}];
 r=await call({type:'run',cells:metricCells,presets:[]});
 assert.equal(r.at(-1).type,'done');
 const savedPacket=r.find(x=>x.type==='result'&&x.i===1)?.savedMetrics;
 assert.equal(savedPacket?.[0]?.name,'plano2');
 r=await call({type:'run',cells:[{id:'3'.repeat(32),source:'loadmetric(plano2);'}, {id:'4'.repeat(32),source:'scalar();'}],presets:savedPacket});
 assert.equal(r.at(-1).type,'done');assert.equal(r.find(x=>x.type==='result'&&x.i===1).results.at(-1).value,'0');
 console.log('Worker saves metrics for later worksheets');
 console.log('PASS Web Worker bridge');
})().catch(e=>{console.error(e);process.exitCode=1;});
