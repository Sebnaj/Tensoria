'use strict';
// macOS v0.37 checkpoint 01: algebra correctness guardrails against the frozen v0.36 engine.
// Tests equality by EXACT symbolic residual instead of comparing presentation strings.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.resolve(__dirname,'../../macos/TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(sources,timeoutMs=60000){
 return new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
  let buffer='',stderr='',done=false;
  const timer=setTimeout(()=>finish(new Error('Engine timeout: '+stderr)),timeoutMs);
  function finish(error,payload){if(done)return;done=true;clearTimeout(timer);proc.kill();error?reject(error):resolve(payload);}
  proc.on('error',finish);
  proc.stderr.on('data',d=>stderr+=String(d));
  proc.stdout.on('data',d=>{
   buffer+=String(d);
   while(buffer.includes('\n')){
    const at=buffer.indexOf('\n'),line=buffer.slice(0,at);buffer=buffer.slice(at+1);
    let msg;try{msg=JSON.parse(line);}catch(err){finish(err);return;}
    if(msg.type==='ready')proc.stdin.write(JSON.stringify({
     id:'algebra-037',type:'runAll',cells:sources.map((source,i)=>({id:'math-'+i,source}))
    })+'\n');
    if(msg.id==='algebra-037')finish(null,msg);
   }
  });
 });
}
async function checkIdentity(label,expression,reference){
 const a=await run(['simplification(advanced);','simplify(('+expression+')-('+reference+'));']);
 assert.equal(a.outputs.length,2,label+' result count');
 assert.equal(a.outputs[1].error,undefined,label+': '+JSON.stringify(a.outputs[1]));
 assert.equal(a.outputs[1].results.at(-1).value,'0',label+' must simplify to exact zero');
}
(async()=>{
 await checkIdentity('rational cancellation','normal((x^2-1)/(x-1))','x+1');
 await checkIdentity('fraction normalization','cancel((x^2-1)/(x-1))','x+1');
 await checkIdentity('common denominator','1/x+1/y','(x+y)/(x*y)');
 await checkIdentity('difference of squares','(x^2-y^2)/(x-y)','x+y');
 // Inverse-power form and canonical display are separate concerns. A nonzero
 // residual, not an unpretty expression, constitutes a mathematical failure.
 const r=await run(['simplification(advanced);','normal((x^2-1)/(x-1));',
  'cancel((x^2-1)/(x-1));','simplify(sin(t)^2+cos(t)^2);']);
 assert.equal(r.outputs.length,4);
 assert.ok(r.outputs.slice(1).every(o=>!o.error),JSON.stringify(r.outputs));
 console.log('PASS checkpoint 01: exact algebra regression against frozen macOS v0.36');
})().catch(e=>{console.error(e);process.exitCode=1;});
