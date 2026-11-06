'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function run(cells,timeout=20000){return new Promise((resolve,reject)=>{
 const p=spawn(process.execPath,[bridge]);let buffer='',done=false;
 const timer=setTimeout(()=>finish(new Error('Timed out '+cells.join(' | '))),timeout);
 function finish(e,v){if(done)return;done=true;clearTimeout(timer);p.kill();e?reject(e):resolve(v);}
 p.on('error',finish);p.stderr.pipe(process.stderr);p.stdout.on('data',chunk=>{buffer+=chunk;while(buffer.includes('\n')){
  const i=buffer.indexOf('\n'),line=buffer.slice(0,i);buffer=buffer.slice(i+1);
  let msg;try{msg=JSON.parse(line);}catch(e){finish(e);return;}
  if(msg.type==='ready')p.stdin.write(JSON.stringify({id:'t36',type:'runAll',cells:cells.map((source,i)=>({id:'c'+i,source}))})+'\n');
  else if(msg.id==='t36')finish(null,msg);
 }});
});}
function value(resp,i){assert.equal(resp.outputs[i]?.error,undefined,JSON.stringify(resp.outputs[i]));return resp.outputs[i].results.at(-1)?.value;}
(async()=>{
 let r=await run(['metric([t,x],[-1,1]);','geodesics();','killingequations([1,0]);','checkkilling([1,0]);','liederivative([1,0],t^2+x);','liederivative([1,0],g{_a _b});','paralleltransport([1,0],[t,x]);','geodesicdeviation([1,0],[0,1]);','covariantlaplacian(t^2+x^2);']);
 for(let i=0;i<r.outputs.length;i++)console.log(i, r.outputs[i].error||r.outputs[i].results?.at(-1)?.value);
 console.log('FULL',JSON.stringify(r.outputs.map(x=>({index:x.index,error:x.error}))));
 assert.match(value(r,1),/acc_t/);
 assert.match(value(r,2),/0/);
 assert.match(value(r,3),/verified/);
 assert.match(value(r,4),/2\*t|t\*2|2t/);
 assert.equal(value(r,6).replace(/\s/g,''),'[1,0]');
 assert.equal(value(r,8),'0');
 r=await run(['metric([t,x],[-1,1]);','V{^a}:=[t^2,x^2];','covariantlaplacian(V{^a});']);
 assert.match(value(r,2),/Tensor/); assert.match(value(r,2),/-2/);
 r=await run(['loadmetric(sphere2);','checkkilling([0,1]);','killingequations([1,0]);']);
 assert.match(value(r,1),/verified/);
 assert.ok(value(r,2).length>4);
 r=await run(['loadmetric(schwarzschild);','checkkilling([1,0,0,0]);','checkkilling([0,0,0,1]);'],40000);
 assert.match(value(r,1),/verified/);assert.match(value(r,2),/verified/);
 r=await run(['metric([t,x],[-1,1]);','checkkilling([t,0]);','2+2;']);
 assert.match(r.outputs[1].error,/Killing condition not verified/);
 assert.equal(r.outputs.length,2);
 console.log('PASS v0.36 GR dynamics');
})().catch(e=>{console.error(e);process.exitCode=1;});
