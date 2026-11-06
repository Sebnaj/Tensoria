'use strict';
// Cross-check engine output against independent textbook results, not only formatting.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function evaluate(cells,timeout=90000){return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[bridge]);let buffer='',done=false;
  const t=setTimeout(()=>finish(Error('Timeout')),timeout);
  function finish(err,val){if(done)return;done=true;clearTimeout(t);p.kill();err?reject(err):resolve(val);}
  p.on('error',finish);p.stderr.on('data',d=>process.stderr.write(d));p.stdout.on('data',d=>{buffer+=d;let n;while((n=buffer.indexOf('\n'))>=0){const v=JSON.parse(buffer.slice(0,n));buffer=buffer.slice(n+1);if(v.type==='ready')p.stdin.write(JSON.stringify({id:'case',type:'runAll',cells:cells.map((source,i)=>({id:'c'+i,source}))})+'\n');else if(v.id==='case')finish(null,v);}});
});}
(async()=>{
  let r=await evaluate(['loadmetric(sphere2);','scalar();','Ricci{_a _b};']);
  assert.equal(r.ok,true);assert.deepEqual(r.outputs.filter(x=>x.error),[]);
  assert.equal(r.outputs[1].results.at(-1).value,'2','unit two-sphere scalar R=2');
  assert.match(r.outputs[2].results.at(-1).value,/\[\[1, 0\], \[0, 1 - cos\(theta\)\^2\]\]/,
    'unit sphere Ricci g_tt=1 and g_pp=sin^2(theta)');
  r=await evaluate(['loadmetric(schwarzschild);','scalar();']);
  assert.equal(r.ok,true);assert.equal(r.outputs[1].results.at(-1).value,'0','Schwarzschild vacuum scalar');
  r=await evaluate(['loadmetric(flrwflat);','kretschmann();']);
  assert.equal(r.ok,true);
  let k=r.outputs[1].results.at(-1).value;
  // Flat FLRW: K = 12 [(a_dot/a)^4 + (a_ddot/a)^2].
  assert.match(k,/12/);assert.match(k,/diff\(a\(t\),t\)/);assert.match(k,/diff\(a\(t\),t,t\)/);
  console.log('PASS v0.32b mathematical references: sphere scalar and Ricci, Schwarzschild scalar, FLRW Kretschmann structure.');
})().catch(e=>{console.error(e);process.exitCode=1;});
