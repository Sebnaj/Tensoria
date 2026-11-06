'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {evaluate}=require('./test-harness.cjs');
function bridgeExchange(messages){
 const script=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[script]);let pending=messages.slice(),results=[],buffer='',ended=false;
  const timer=setTimeout(()=>done(Error('Bridge IPC timeout')),60000);
  function done(err,value){if(ended)return;ended=true;clearTimeout(timer);child.kill();err?reject(err):resolve(value)}
  child.on('error',done);
  child.stdout.on('data',chunk=>{
   buffer+=String(chunk);
   while(buffer.includes('\n')){
    const k=buffer.indexOf('\n'),line=buffer.slice(0,k);buffer=buffer.slice(k+1);
    let data;try{data=JSON.parse(line)}catch(e){done(e);return}
    if(data.type==='ready'){child.stdin.write(JSON.stringify({...pending.shift(),id:'0'})+'\n');continue}
    if(data.id!==undefined){results.push(data);if(!pending.length){done(null,results);return}
     child.stdin.write(JSON.stringify({...pending.shift(),id:String(results.length)})+'\n');}
   }
  });
 });
}
(async()=>{
 let r=await evaluate(['metric([t,x],[-1,1]);','1/0;','2+2;']);
 assert.equal(r.halted,true,'Execute All must stop at first failure');
 assert.match(r.errors[1],/zero|division|denominator/i);
 assert.equal(r[2],undefined,'Later cells must not run after failure');
 const cells=[{id:'c0',source:'metric([t,x],[-1,1]);'},{id:'c1',source:'verifyzero(t-t);'}];
 const packet=await bridgeExchange([{type:'runAll',cells},{type:'inspect'},{type:'reset'}]);
 assert.equal(packet[0].ok,true);
 assert.equal(typeof packet[0].snapshotString,'string');
 assert.ok(packet[0].snapshotString.length>50);
 assert.equal(packet[1].ok,true);
 assert.equal(packet[2].ok,true);
 assert.deepEqual(packet[2].outputs,[]);
 console.log('PASS checkpoint 05: stop at first error, inspection and explicit reset');
})().catch(e=>{console.error(e);process.exitCode=1;});
