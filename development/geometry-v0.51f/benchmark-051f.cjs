'use strict';
/* Local-only cold-process benchmark. No GitHub Actions.
 * Run: node development/geometry-v0.51f/benchmark-051f.cjs
 * Optional: ... --kerr
 * Reports backend call counts and final output length. A short result alone
 * is not a correctness proof; run test-factored-051f.cjs independently.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const cases={
 sphere:{metric:'loadmetric(sphere2)',old:'RicciScalar()',next:'scalar_factored051f()'},
 schwarzschild:{metric:'loadmetric(schwarzschild)',old:'ricci(1,1)',next:'ricci_factored051f(1,1)'},
 flrw:{metric:'loadmetric(flrwflat)',old:'RicciScalar()',next:'scalar_factored051f()'},
 offdiag2d:{metric:'metric([t,x],[[1,t],[t,2+t^2]])',old:'RicciScalar()',next:'scalar_factored051f()'},
 kerr:{metric:'loadmetric(kerr)',old:'christoffel(2,1,1)',next:'christoffel_factored051f(2,1,1)'}
};
if(process.argv[2]==='--worker'){
 (async()=>{
  const spec=cases[process.argv[3]],mode=process.argv[4];
  if(!spec||!['old','next'].includes(mode))throw Error('Unknown benchmark specification');
  const root=path.resolve(__dirname,'../../web/dist');
  const manifest=require(path.join(root,'engine-manifest-050.json'));
  vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
  for(const file of manifest.bridgeOrder){
   if(file==='session'){
    require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
    require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
    require(path.join(__dirname,'geometry-051f-experimental.js'));
   }
   require(path.join(root,file+'.js'));
  }
  const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
  const k=new TensorKernel(m);
  k.run(spec.metric+';');
  const beforeMem=process.memoryUsage(),first=mode==='old'?spec.old:spec.next;
  const orig=k.call.bind(k);let calls=0;
  k.call=(...args)=>{calls++;return orig(...args);};
  const begin=performance.now();
  const output=k.run(first+';').at(-1).value;
  const elapsed=performance.now()-begin;
  const coldCalls=calls;
  const mem=process.memoryUsage();
  const since=performance.now();
  const warm=k.run(first+';').at(-1).value;
  const warmElapsed=performance.now()-since;
  console.log(JSON.stringify({
   metric:process.argv[3],method:mode,cold_ms:elapsed,warm_ms:warmElapsed,
   cold_backend_calls:coldCalls,warm_backend_calls:calls-coldCalls,output_length:output.length,
   linear_wasm_bytes:m.HEAPU8?.buffer?.byteLength??null,
   rss_bytes:mem.rss,heap_used_bytes:mem.heapUsed,
   heap_delta_bytes:mem.heapUsed-beforeMem.heapUsed,
   identical_warm:warm===output
  }));
 })().catch(err=>{console.error(err.stack||err);process.exitCode=1;});
}else{
 const names=['sphere','schwarzschild','flrw','offdiag2d'];
 if(process.argv.includes('--kerr'))names.push('kerr');
 const repeats=process.argv.includes('--once')?1:3;
 const timeoutMs=process.argv.includes('--kerr')?60000:30000;
 const results=[];
 for(const name of names)for(const mode of ['old','next']){
  const trials=[];
  for(let i=0;i<repeats;i++){
   const run=spawnSync(process.execPath,[__filename,'--worker',name,mode],
     {encoding:'utf8',timeout:timeoutMs,maxBuffer:2*1024*1024});
   if(run.error||run.status!==0){
    trials.push({error:String(run.error||run.stderr||'exit '+run.status).slice(0,400)});
   }else{
    try{trials.push(JSON.parse(run.stdout.trim().split('\n').at(-1)));}
    catch(err){trials.push({error:'Invalid benchmark output: '+String(err)});}
   }
  }
  const good=trials.filter(t=>!t.error);
  const median=good.length?good.map(t=>t.cold_ms).sort((a,b)=>a-b)[Math.floor(good.length/2)]:null;
  results.push({metric:name,method:mode,median_cold_ms:median,
    runs:trials.length,completed:good.length,details:trials});
  console.log(name.padEnd(15),mode.padEnd(5),
    median===null?'FAILED':median.toFixed(2)+' ms',
    good.length+'/'+trials.length,'successful runs');
 }
 const out=path.join(process.cwd(),'tensoria-051f-local-benchmark.json');
 fs.writeFileSync(out,JSON.stringify({timestamp:new Date().toISOString(),
  note:'Real WASM; cold independent Node processes; wall-clock medians, NOT equivalence certification',
  results},null,2));
 console.log('Wrote '+out);
 if(results.some(x=>x.completed===0))process.exitCode=1;
}
