'use strict';
// Read-only inspector metadata from the real engine, including saved snapshot restoration.
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const path = require('node:path');
const engine = path.join(__dirname, 'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function openEngine() {
  return await new Promise((resolve,reject) => {
    const p = spawn(process.execPath,[engine]); let buffer = '', queued = [];
    p.on('error',reject);
    p.stderr.on('data', d => process.stderr.write(d));
    p.stdout.on('data',chunk => {
      buffer+=chunk.toString(); let pos;
      while((pos=buffer.indexOf('\n'))!==-1) {
        const msg=JSON.parse(buffer.slice(0,pos));buffer=buffer.slice(pos+1);
        if(msg.type==='ready')resolve({p,send:payload => new Promise(done => {
          queued.push(done);p.stdin.write(JSON.stringify(payload)+'\n');
        })});
        else if(queued.length)queued.shift()(msg);
      }
    });
  });
}
(async()=>{
  let e=await openEngine();
  const cells=[{id:'a',source:'loadmetric(schwarzschild);'},{id:'b',source:'scalar();'}];
  const a=await e.send({id:'1',type:'runAll',cells});
  assert.equal(a.ok,true);
  assert.equal(a.metric.name,'schwarzschild');
  assert.equal(a.metric.dimension,4);
  assert.deepEqual(a.metric.coordinates,['t','r','theta','phi']);
  assert.equal(a.metric.diagonal,true);
  assert.equal(a.metric.matrix.length,4);
  assert.ok(a.metric.matrix[0][0].includes('M'));
  const saved=a.snapshotString; e.p.kill();
  e=await openEngine();
  const restored=await e.send({id:'2',type:'restore',snapshotString:saved});
  assert.equal(restored.ok,true);
  assert.equal(restored.metric.dimension,4);
  assert.deepEqual(restored.metric.matrix,a.metric.matrix);
  e.p.kill();
  e=await openEngine();
  const lightcone={name:'lightcone',label:'Lightcone',coordinates:['u','v'],metric:'[[0,1],[1,0]]',dependencies:[]};
  const b=await e.send({id:'3',type:'runAll',presets:[lightcone],cells:[{id:'a',source:'loadmetric(lightcone);'}]});
  assert.equal(b.ok,true);
  assert.equal(b.metric.diagonal,false);
  assert.equal(b.metric.matrix[0][1],'1');
  assert.equal(b.metric.matrix[1][0],'1');
  e.p.kill();
  console.log('PASS: Schwarzschild metadata, snapshot restoration, non-diagonal metric inspector.');
})().catch(e=>{console.error(e);process.exitCode=1;});
