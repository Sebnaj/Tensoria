'use strict';
// node bridge-smoke-test.cjs; no browser or Xcode required.
const path = require('node:path');
const {spawn} = require('node:child_process');
const bridge = path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function create() {
  return new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,[bridge]);let buffer='',pending=[];
    p.stderr.on('data',d=>process.stderr.write(d));
    p.stdout.on('data',chunk=>{
      buffer+=chunk;let idx;
      while((idx=buffer.indexOf('\n'))>=0){
        const msg=JSON.parse(buffer.slice(0,idx));buffer=buffer.slice(idx+1);
        if(msg.type==='ready')resolve({p,send:payload=>new Promise(done=>{
          pending.push(done);p.stdin.write(JSON.stringify(payload)+'\n');
        })});
        else if(pending.length)pending.shift()(msg);
      }
    });
    p.once('error',reject);
  });
}
(async()=>{
  const cells=[{id:'a',source:'loadmetric(schwarzschild);'},
               {id:'b',source:'scalar();'},
               {id:'c',source:'output(2);'}];
  let proc=await create();
  let result=await proc.send({id:'run',type:'runAll',cells});
  if(!result.ok||result.outputs[1]?.results?.at(-1)?.value!=='0')throw Error('Schwarzschild scalar test failed');
  const snapshotString=result.snapshotString;proc.p.kill();
  proc=await create();
  result=await proc.send({id:'resume',type:'runCell',cells,index:2,snapshotString});
  if(!result.ok||result.outputs[0]?.results?.at(-1)?.value!=='0')throw Error('Snapshot restore test failed');
  proc.p.kill();proc=await create();
  const custom=[{name:'mypolar',label:'Polar plane',coordinates:['r','theta'],metric:'[1,r^2]',dependencies:[]}];
  result=await proc.send({id:'custom',type:'runAll',cells:[{id:'x',source:'loadmetric(mypolar);scalar();'}],presets:custom});
  if(!result.ok||result.outputs[0]?.results?.at(-1)?.value!=='0')throw Error('Custom metrics test failed');
  proc.p.kill();
  console.log('PASS: Schwarzschild, session restore, and custom metric calculations.');
})().catch(err=>{console.error(err);process.exitCode=1});
