'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
const project=path.join(__dirname,'.preview/Tensoria.xcodeproj/project.pbxproj');
if(!fs.existsSync(bridge)||!fs.existsSync(project))throw Error('First run: node development/macos-v0.43/build.cjs');
assert.equal((fs.readFileSync(project,'utf8').match(/MARKETING_VERSION = 0\.43\.0;/g)||[]).length,2);
assert.ok(fs.readFileSync(bridge,'utf8').includes("'field-equations-041','math-043','session'"));
function run(source){return new Promise((resolve,reject)=>{
 const proc=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
 let buf='',errors='',ended=false;
 const timeout=setTimeout(()=>finish(Error('Local test timeout: '+source+' '+errors)),75000);
 function finish(error,packet){if(ended)return;ended=true;clearTimeout(timeout);proc.kill();error?reject(error):resolve(packet);}
 proc.on('error',finish);proc.stderr.on('data',v=>errors+=String(v));
 proc.stdout.on('data',v=>{buf+=String(v);while(buf.includes('\n')){
  const offset=buf.indexOf('\n'),line=buf.slice(0,offset);buf=buf.slice(offset+1);
  let event;try{event=JSON.parse(line)}catch(error){finish(error);return;}
  if(event.type==='fatal'){finish(Error(event.error||'Engine fatal'));return;}
  if(event.type==='ready')proc.stdin.write(JSON.stringify({id:'v043',type:'runAll',cells:[{id:'c0',kind:'calculation',source}]})+'\n');
  if(event.id==='v043'){finish(null,event);return;}
 }});});}
async function pass(source){
 const r=await run(source);
 assert.equal(r.halted,false,'Unexpected halt for '+source+': '+JSON.stringify(r));
 assert.ok(!r.outputs?.[0]?.error,'Unexpected cell error for '+source+': '+JSON.stringify(r));
 return r.outputs?.[0]?.results?.at(-1)?.value||'';
}
async function fail(source){
 const r=await run(source);
 assert.equal(r.halted,true,'Expected halt for '+source+': '+JSON.stringify(r));
 assert.equal(r.failedIndex,0,'Incorrect failing cell index');
 assert.ok(r.outputs?.[0]?.error,'No diagnostic was displayed');
 return r.outputs[0].error;
}
(async()=>{
 assert.ok((await pass('algebracheck(x^2-1,(x-1)*(x+1))')).includes('Verified algebraic identity'));
 assert.ok((await pass('algebracheck((x^2-1)/(x-1),x+1)')).includes('common domain'));
 assert.ok((await fail('algebracheck(x+1,x+2)')).includes('Not an algebraic identity'));
 assert.ok((await pass('algebracheck(x^2,x)')).includes('NOT verified'));
 for(const expression of [
  'factor(x^2-1)','normal((x^2-1)/(x-1))',
  'cancel((x^2-1)/(x-1))','collect(x^2+2*x+1,x)',
  'solve([x+y=3,x-y=1],[x,y])',
  'pdesubstitute(diff(f(t),t)+2,[diff(f(t),t)=3])'
 ])await pass(expression);
 assert.ok((await pass('fielddiagnose([x=0,x=0,x*y=0])')).includes('does NOT prove differential independence'));
 await fail('fielddiagnose([1=2])');
 await pass('fieldbasis([x+y=2,x-y=0],[x,y])');
 await fail('fieldbasis([a*x=0,a*x=1],[x])');
 assert.ok((await pass('pdechecksystem([diff(f(t,x),t)=x,diff(f(t,x),x)=t],[t,x])')).includes('Necessary pairwise'));
 assert.ok((await fail('pdechecksystem([diff(f(t,x),t)=x,diff(f(t,x),x)=2*t],[t,x])')).includes('Incompatible PDE'));
 const symbolic=await pass('pdechecksystem([diff(f(t,x),t)=a*x,diff(f(t,x),x)=b*t],[t,x])');
 assert.ok(!symbolic.includes('verified for'),'Unresolved symbolic condition incorrectly reported as verified.');
 await pass('pdeprolongrules([diff(f(t,x),t)=x,diff(f(t,x),x)=t],[t,x])');
 await fail('pdeprolongrules([diff(f(t,x),t)=x,diff(f(t,x),x)=2*t],[t,x])');
 console.log('PASS v0.43 algebra, field equations and PDE local regressions');
})().catch(e=>{console.error(e);process.exitCode=1;});
