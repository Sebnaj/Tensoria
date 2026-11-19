'use strict';
// Runs mathematical commands in a LOCAL Node process and records duration.
// Bounded time, bounded output, per-case process isolation; NEVER calls GitHub.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
const output=path.join(__dirname,'.preview/performance-045.json');
if(!fs.existsSync(bridge))throw Error('Generate v0.45 first: node development/macos-v0.45/build.cjs');
const extended=process.argv.includes('--extended');
const heavy=process.argv.includes('--heavy');
if(heavy&&!process.argv.includes('--i-understand'))
 throw Error('Heavy GR symbolic calculations can exhaust memory. Re-run with --heavy --i-understand, using one local process per metric.');
const quick=[
 {id:'minkowski',source:'restart();loadmetric(minkowskicart);fieldcomponents(Einstein);',timeMs:45000,expect:'zeroMatrix'},
 {id:'sphere2',source:'restart();loadmetric(sphere2);RicciScalar();',timeMs:45000,expect:'sphereScalar'}
];
const more=[
 {id:'schwarzschild',source:'restart();loadmetric(schwarzschild);fieldequations(Einstein,0);',timeMs:90000,expect:'emptyEquations'},
 {id:'vaidya',source:'restart();loadmetric(vaidya);algebracheck(einstein(1,1),2*diff(M(v),v)/r^2);',timeMs:90000,expect:'provenIdentity'}
];
const costly=[
 {id:'kerr',source:'restart();loadmetric(kerr);RicciScalar();',timeMs:120000,expect:'zeroScalar'},
 {id:'ltb',source:'restart();loadmetric(ltb);einstein(1,1);',timeMs:120000,expect:'resultOnly'},
 {id:'szekeresI',source:'restart();loadmetric(szekeresI);ricci(1,1);',timeMs:120000,expect:'resultOnly'},
 {id:'szekeresII',source:'restart();loadmetric(szekeresII);ricci(1,1);',timeMs:120000,expect:'resultOnly'},
 {id:'szekeresszafron',source:'restart();loadmetric(szekeresszafron);ricci(1,1);',timeMs:120000,expect:'resultOnly'}
];
const tests=[...quick,...(extended||heavy?more:[]),...(heavy?costly:[])];
function check(test,value){
 const val=String(value||'').trim();
 if(test.expect==='resultOnly')return {verified:false,detail:'A symbolic result was returned, but has NOT been compared with an independent full-field-equation oracle.'};
 if(test.expect==='zeroMatrix'){
  let matrix;try{matrix=JSON.parse(val)}catch{return {verified:false,detail:'Could not parse the full Einstein matrix: '+val.slice(0,160)};}
  if(!Array.isArray(matrix)||matrix.length!==4||matrix.some(row=>!Array.isArray(row)||row.length!==4||row.some(x=>Number(x)!==0)))
   return {verified:false,detail:'Minkowski Einstein tensor must be a zero 4x4 matrix: '+val.slice(0,160)};
  return {verified:true,detail:'Einstein tensor is exactly zero 4x4 matrix'};
 }
 if(test.expect==='sphereScalar')return {verified:val==='2',detail:'Expected Ricci scalar 2, received '+val.slice(0,160)};
 if(test.expect==='emptyEquations')return {verified:val==='[]',detail:'Expected zero independent vacuum Einstein equations, received '+val.slice(0,160)};
 if(test.expect==='zeroScalar')return {verified:val==='0',detail:'Expected scalar curvature 0, received '+val.slice(0,160)};
 if(test.expect==='provenIdentity')return {verified:val.includes('Verified algebraic identity'),detail:'Vaidya G_vv comparison: '+val.slice(0,180)};
 return {verified:false,detail:'Unknown acceptance criterion'};
}
async function run(test){
 return new Promise(resolve=>{
  const start=process.hrtime.bigint();
  const child=spawn(process.execPath,['--max-old-space-size=1024',bridge],{stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='',finished=false,progress=-1;
  function finish(status,detail,packet){
   if(finished)return;finished=true;clearTimeout(timeout);
   if(child.pid){child.kill('SIGKILL');}
   const elapsedMs=Number(process.hrtime.bigint()-start)/1e6;
   // After restart() and loadmetric(), the actual probe is in the final cell.
   const value=packet?.outputs?.at(-1)?.results?.at(-1)?.value??'';
   const failure=packet?.outputs?.find(x=>x.error)?.error||packet?.error||null;
   const completed=status==='completed'&&packet?.ok===true&&packet?.halted!==true;
   const verdict=completed?check(test,value):{
    verified:false,
    detail:failure||detail||('Engine rejected request: ok='+String(packet?.ok)+
      ', halted='+String(packet?.halted)+', failedIndex='+String(packet?.failedIndex)+'.')
   };
   resolve({id:test.id,source:test.source,status,verified:verdict.verified,
    detail:verdict.detail,elapsedMs:Math.round(elapsedMs),resultLength:String(value).length,
    failure,failedIndex:packet?.failedIndex??null,halted:packet?.halted??null,
    note:'The JS heap is capped at 1024 MB. Native/WASM memory may require additional OS memory.'});
  }
  const timeout=setTimeout(()=>finish('timeout','Stopped after local time limit '+test.timeMs+' ms.'),test.timeMs);
  child.on('error',err=>finish('process-error',String(err)));
  child.stdin.on('error',()=>{});
  child.stderr.on('data',buffer=>{stderr+=String(buffer);if(stderr.length>250000)stderr=stderr.slice(-250000);});
  child.stdout.on('data',buffer=>{
   stdout+=String(buffer);
   if(stdout.length>8*1024*1024){finish('output-limit','Engine returned more than 8 MiB of output; stopped.');return;}
   while(stdout.includes('\n')){
    const end=stdout.indexOf('\n'),line=stdout.slice(0,end);stdout=stdout.slice(end+1);
    let message;try{message=JSON.parse(line)}catch(e){finish('invalid-json',String(e));return;}
    if(message.type==='fatal'){finish('fatal',String(message.error||'Engine fatal'));return;}
    if(message.type==='ready'){
     // Run the metric switch in its own cell, matching the .tw notebooks.
     // These dedicated benchmarks use no semicolons within expressions.
     const commands=test.source.split(';').map(s=>s.trim()).filter(Boolean);
     child.stdin.write(JSON.stringify({id:'curvature045',type:'runAll',trackProgress:true,
      cells:commands.map((source,i)=>({id:'benchmark-cell-'+i,kind:'calculation',source:source+';'}))})+'\n');
    }
    if(message.type==='progress')progress=message.index;
    if(message.id==='curvature045'){finish('completed',null,message);return;}
   }
  });
  child.on('close',code=>{if(!finished)finish('terminated','Engine terminated before completion, code '+code+', last progress index '+progress+': '+stderr.slice(-400));});
 });
}
(async()=>{
 const records=[];
 for(const test of tests){
  console.log('RUN '+test.id+' (local only; limit '+test.timeMs+' ms)');
  const rec=await run(test);
  records.push(rec);
  console.log((rec.verified?'PASS ':rec.status==='completed'&&test.expect==='resultOnly'?'UNVERIFIED ':'FAIL ')+rec.id+': '+rec.elapsedMs+' ms; '+rec.detail+(rec.failedIndex!==null?' [cell '+(rec.failedIndex+1)+']':''));
 }
 const report={version:'0.45',timeUTC:new Date().toISOString(),mode:heavy?'heavy':extended?'extended':'quick',records};
 fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
 console.log('Local performance report: '+output);
 const failures=records.filter(r=>r.status!=='completed'||(r.verified===false&&!costly.some(x=>x.id===r.id)));
 if(failures.length){console.error('Unverified/failed required cases: '+failures.map(x=>x.id).join(', '));process.exitCode=1;}
})().catch(error=>{console.error(error);process.exitCode=1;});
