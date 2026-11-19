'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(cells){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
  let buf='',err='',done=false;
  const timer=setTimeout(()=>finish(Error('Timeout: '+err)),90000);
  function finish(e,r){if(done)return;done=true;clearTimeout(timer);child.kill();e?reject(e):resolve(r);}
  child.on('error',finish);child.stderr.on('data',x=>err+=x);
  child.stdout.on('data',x=>{buf+=x;while(buf.includes('\n')){const n=buf.indexOf('\n'),line=buf.slice(0,n);buf=buf.slice(n+1);let m;try{m=JSON.parse(line)}catch(e){return finish(e)}if(m.type==='fatal')return finish(Error(m.error));if(m.type==='ready')child.stdin.write(JSON.stringify({id:'v040',type:'runAll',cells:cells.map((source,i)=>({id:'c'+i,kind:'calculation',source}))})+'\n');if(m.id==='v040')return finish(null,m);}});
 });
}
async function success(source){const r=await run([source]);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.halted,false,JSON.stringify(r));assert.equal(r.outputs.length,1);assert.equal(r.outputs[0].error,undefined,JSON.stringify(r.outputs[0]));return r;}
async function fail(source){const r=await run([source]);assert.equal(r.halted,true,JSON.stringify(r));assert.equal(r.failedIndex,0);return r;}
(async()=>{
 await success('solve([x+y+z=6,x-y=0,z=2],[x,y,z])');
 await success('solve([x+y=3,x-y=1],[x,y])');
 await fail('solve([x+y=1,x+y=2],[x,y])');
 await success('dsolve(diff(y(t),t)=2*y(t),y(t))');
 await success('dsolve(diff(y(t),t)=3,y(t))');
 await success('dsolve(diff(y(t),t)=t,y(t))');
 await success('dsolve(diff(y(t),t)=t^2+2*t+1,y(t))');
 await success('dsolve(diff(y(t),t)=t^3,y(t),y(0)=2)');
 await fail('dsolve(diff(y(t),t)=t^4,y(t))');
 await success('dsolve(diff(y(t),t)=2*y(t)+3,y(t))');
 await success('dsolve(diff(y(t),t)=2*y(t),y(t),y(0)=3)');
 await success('dsolve(diff(y(t),t,t)=0,y(t))');
 await success('dsolve(diff(y(t),t,t)=4,y(t))');
 await success('dsolve(diff(y(t),t,t)=4,y(t),[y(0)=3,diff(y(0),t)=2])');
 await success('dsolve(diff(y(t),t)=y(t)^2,y(t))');
 await success('dsolve(diff(y(t),t)=2*y(t)^2,y(t))');
 await fail('dsolve(diff(y(t),t)=y(t)^3,y(t))');
 console.log('Tensoria v0.40 symbolic runtime tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
