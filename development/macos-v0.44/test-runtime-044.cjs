'use strict';
// Live local engine checks, without macOS GUI or GitHub Actions.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
if(!fs.existsSync(bridge))throw Error('First run: node development/macos-v0.44/build.cjs');
const full=process.argv.includes('--all'),master=process.argv.includes('--master');
const samples=[
 {name:'minkowskicart',coordinates:['t','x','y','z']},
 {name:'schwarzschild',coordinates:['t','r','theta','phi']},
 {name:'flrwflat',coordinates:['t','x','y','z']},
 {name:'kerr',coordinates:['t','r','theta','phi']},
 {name:'vaidya',coordinates:['v','r','theta','phi']},
 {name:'ltb',coordinates:['t','r','theta','phi']},
 {name:'szekeresszafron',coordinates:['t','z','x','y']},
 {name:'szekeresI',coordinates:['t','z','x','y']},
 {name:'szekeresII',coordinates:['t','z','x','y']}
];
function packet(cells,timeoutMs=120000){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
  let buf='',stderr='',done=false;
  const timer=setTimeout(()=>finish(Error('Local geometry test timeout after '+timeoutMs/1000+' sec: '+stderr)),timeoutMs);
  function finish(err,result){if(done)return;done=true;clearTimeout(timer);child.kill();err?reject(err):resolve(result);}
  child.on('error',finish);child.stderr.on('data',d=>stderr+=String(d));
  child.stdout.on('data',d=>{buf+=String(d);while(buf.includes('\n')){
   const end=buf.indexOf('\n'),line=buf.slice(0,end);buf=buf.slice(end+1);
   let event;try{event=JSON.parse(line);}catch(e){finish(e);return;}
   if(event.type==='fatal'){finish(Error(event.error||'Engine fatal'));return;}
   if(event.type==='ready')child.stdin.write(JSON.stringify({
     id:'v044',type:'runAll',cells:cells.map((c,i)=>({id:c.id||'c'+i,kind:c.kind||'calculation',source:c.source??c})),trackProgress:true
   })+'\n');
   if(event.id==='v044'){finish(null,event);return;}
  }});
 });
}
async function verifyOne(name){
 const details=samples.find(x=>x.name===name);
 const cells=[{source:'restart();'},{source:'loadmetric('+name+');'},{source:'fieldcomponents(g);'}];
 const r=await packet(cells);
 assert.equal(r.ok,true,name+': '+JSON.stringify(r));
 assert.equal(r.halted,false,name+': '+JSON.stringify(r.outputs));
 assert.equal(r.outputs.length,3,name+' must compute all three cells');
 assert.deepEqual(r.metric.coordinates,details.coordinates,name+' coordinate order');
 assert.equal(r.metric.dimension,4);
 const m=r.metric.matrix;
 assert.ok(m.length===4&&m.every(row=>row.length===4),name+' must yield a 4x4 tensor');
 assert.ok(r.outputs[2].results?.at(-1)?.latex?.includes('\\begin{pmatrix}'),name+' matrix display');
 if(name==='minkowskicart'){
  assert.equal(m[0][0],'-1');assert.equal(m[1][1],'1');
 }
 if(name==='vaidya'){
  assert.equal(m[0][1],'1');assert.equal(m[1][0],'1');assert.equal(m[1][1],'0');
 }
 if(name==='kerr'){
  assert.equal(m[0][3],m[3][0]);
  assert.ok(m[0][3].includes('a')&&m[0][3].includes('M'),'Kerr off-diagonal tphi');
 }
 if(name==='ltb')assert.ok(m[1][1].includes('R')&&m[1][1].includes('k(r)'));
 if(name==='szekeresszafron')assert.ok(m[1][1].includes('alpha')&&m[2][2].includes('beta'));
 if(name==='szekeresI')assert.ok(m[1][1].includes('Phi')&&m[2][2].includes('nu'));
 if(name==='szekeresII')assert.ok(m[1][1].includes('lambda')&&m[2][2].includes('Phi'));
 console.log('PASS '+name+' metric load and matrix display');
}
(async()=>{
 const selected=full?samples.map(x=>x.name):['minkowskicart','schwarzschild','kerr','vaidya'];
 for(const name of selected)await verifyOne(name);
 if(master){
  const file=path.join(__dirname,'notebooks/00-MAESTRO-seis-metricas.tw');
  const doc=JSON.parse(fs.readFileSync(file,'utf8'));
  const cells=doc.cells.map(c=>({id:c.id,kind:c.kind,source:c.source}));
  const metrics=cells.flatMap((c,i)=>c.source.startsWith('loadmetric(')?[i]:[]);
  assert.equal(metrics.length,6,'Expected 6 metric sections');
  for(const index of metrics)assert.equal(cells[index-1].source,'restart();','Every metric needs immediate restart');
  const response=await packet(cells,360000);
  assert.equal(response.halted,false,'Master validation stopped: '+JSON.stringify(response.outputs));
  assert.equal(response.ok,true,'Master execution failed');
  assert.deepEqual(response.metric.coordinates,['t','z','x','y'],'Last metric is class II');
  console.log('PASS master notebook: all six metrics, restart before each switch');
 }
 console.log('NOTE: Full Ricci/Kerr/Vaidya/Szekeres curvature is not certified by these metric-loading checks.');
})().catch(e=>{console.error(e);process.exitCode=1;});
