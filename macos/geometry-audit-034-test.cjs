'use strict';
// Independent, published-form analytic reference values are encoded explicitly.
// Conventions: signature (-,+,+,+), R^a_{bcd}=d_c Gamma^a_db-d_d Gamma^a_cb+...
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(source,timeout=30000){
 return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[bridge]);let buf='',done=false;
  const timer=setTimeout(()=>finish(new Error('Calculation timeout: '+source)),timeout);
  function finish(err,obj){if(done)return;done=true;clearTimeout(timer);p.kill();err?reject(err):resolve(obj);}
  p.on('error',finish);
  p.stdout.on('data',chunk=>{
   buf+=chunk;
   while(buf.includes('\n')){
    const cut=buf.indexOf('\n'),line=buf.slice(0,cut);buf=buf.slice(cut+1);
    let x;try{x=JSON.parse(line)}catch(e){finish(e);return;}
    if(x.type==='ready')p.stdin.write(JSON.stringify({id:'audit',type:'runAll',cells:[{id:'one',source}]})+'\n');
    if(x.id==='audit')finish(null,x.outputs?.[0]);
   }
  });
 });
}
async function exact(source,expected){const r=await run(source);assert.ok(r&&!r.error,source+': '+(r?.error||'no output'));assert.equal(r.results?.at(-1)?.value,expected,source);}
async function message(source,pattern){const r=await run(source);assert.ok(r&&!r.error,r?.error||source);assert.match(r.results.at(-1).value,pattern);}
(async()=>{
 await exact('loadmetric(minkowskicart); RicciScalar();','0');
 await exact('loadmetric(minkowskispherical); RicciScalar();','0');
 await exact('loadmetric(sphere2); RicciScalar();','2');
 await exact('loadmetric(sphere2); simplify(riemann(1,2,1,2)-sin(theta)^2);','0');
 await exact('loadmetric(schwarzschild); RicciScalar();','0');
 await exact('loadmetric(schwarzschild); simplify(kretschmann()-48*M^2/r^6);','0');
 await exact('loadmetric(flrwflat); simplify(RicciScalar()-6*(diff(a(t),t,t)/a(t)+diff(a(t),t)^2/a(t)^2));','0');
 await exact('loadmetric(flrwflat); simplify(ricci(1,1)+3*diff(a(t),t,t)/a(t));','0');
 for(const preset of ['sphere2','minkowskispherical','schwarzschild','flrwflat']){
  await message('loadmetric('+preset+'); checkgeometry();',/Basic Levi-Civita geometry audit passed/);
 }
 await message('loadmetric(sphere2); checkmetriccompatibility();',/Metric compatibility verified/);
 await message('loadmetric(sphere2); checkriccisymmetry();',/Ricci tensor symmetry verified/);
 await message('loadmetric(sphere2); checkbianchi(); checkbianchi2();',/Second differential Bianchi identity verified/);
 const bad=await run('loadmetric(sphere2); checkgeometry(100);');
 assert.match(bad.error,/without arguments/);
 const noMetric=await run('checkgeometry();');
 assert.match(noMetric.error,/metric|Metric|frame|dimension/i);
 console.log('PASS v0.34 exact 2D/4D geometry reference values, component audits, Bianchi and errors (16 cases)');
})().catch(e=>{console.error(e);process.exitCode=1});
