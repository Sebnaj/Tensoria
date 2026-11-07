'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
function run(source){return new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
 let buf='',stderr='',done=false;
 const timeout=setTimeout(()=>finish(Error('Runtime timeout: '+stderr)),60000);
 function finish(e,r){if(done)return;done=true;clearTimeout(timeout);child.kill();e?reject(e):resolve(r);}
 child.on('error',finish);child.stderr.on('data',x=>stderr+=x);
 child.stdout.on('data',x=>{buf+=x;while(buf.includes('\n')){const end=buf.indexOf('\n'),line=buf.slice(0,end);buf=buf.slice(end+1);let msg;try{msg=JSON.parse(line);}catch(e){return finish(e);}if(msg.type==='fatal')return finish(Error(msg.error));if(msg.type==='ready')child.stdin.write(JSON.stringify({id:'v041',type:'runAll',cells:[{id:'c0',kind:'calculation',source}]})+'\n');if(msg.id==='v041')return finish(null,msg);}});
});}
async function ok(s){const r=await run(s);assert.equal(r.halted,false,s+': '+JSON.stringify(r.outputs));return r;}
async function bad(s){const r=await run(s);assert.equal(r.halted,true,s);return r;}
(async()=>{
 await ok('fieldresiduals([x+y=3,x-y=1])');
 await ok('independenteqs([x=1,x=1,x-x=0,y=2])');
 await ok('pdesubstitute(diff(f(t),t)+2,[diff(f(t),t)=3])');
 await ok('pdeprolong(diff(f(t),t)=t,t,2)');
 await ok('pdecompatibility(diff(f(t,x),t)=x,diff(f(t,x),x)=t,t,x)');
 await bad('pdecompatibility(diff(f(t,x),t)=x,diff(g(t,x),x)=t,t,x)');
 await ok('fieldreduce([diff(f(t),t)=3,diff(f(t),t)=3],[diff(f(t),t)=3])');
 await bad('pdeprolong(diff(f(t),t)=t,t,5)');
 await bad('pdesubstitute(x,[x=3])');
 await bad('independenteqs([x=1,2])');
 console.log('PASS v0.41 bounded field equation utilities');
})().catch(e=>{console.error(e);process.exitCode=1;});
