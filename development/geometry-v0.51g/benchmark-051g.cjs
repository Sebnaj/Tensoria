'use strict';
/* Tensoria 0.51g local-only cold-process benchmark.
 * No GitHub Actions; every trial starts a fresh Node + frozen SymEngine WASM.
 * Usage:
 *   node development/geometry-v0.51g/benchmark-051g.cjs --once
 *   node development/geometry-v0.51g/benchmark-051g.cjs --kerr --once
 *   node development/geometry-v0.51g/benchmark-051g.cjs --kerr-scalar --once
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const registry={
 sphere:{metric:'loadmetric(sphere2)',commands:{
   baseline:'RicciScalar()',direct:'scalar_direct051g()',trace:'scalar_trace051g()',planned:'scalar_planned051g()'}},
 schwarzschild:{metric:'loadmetric(schwarzschild)',commands:{
   baseline:'RicciScalar()',direct:'scalar_direct051g()',trace:'scalar_trace051g()',planned:'scalar_planned051g()'}},
 flrw:{metric:'loadmetric(flrwflat)',commands:{
   baseline:'RicciScalar()',direct:'scalar_direct051g()',trace:'scalar_trace051g()',planned:'scalar_planned051g()'}},
 offdiag2d:{metric:'metric([t,x],[[1,t],[t,2+t^2]])',commands:{
   baseline:'RicciScalar()',direct:'scalar_direct051g()',trace:'scalar_trace051g()',planned:'scalar_planned051g()'}},
 vaidya:{metric:'loadmetric(vaidya)',commands:{
   baseline:'RicciScalar()',direct:'scalar_direct051g()',trace:'scalar_trace051g()',planned:'scalar_planned051g()'}},
 kerr_rtt:{metric:'loadmetric(kerr)',commands:{
   baseline:'ricci(1,1)',direct:'ricci_direct051g(1,1)',trace:'ricci_trace051g(1,1)',planned:'ricci_planned051g(1,1)'}},
 kerr_scalar:{metric:'loadmetric(kerr)',commands:{
   baseline:'RicciScalar()',direct:'scalar_direct051g()',trace:'scalar_trace051g()',planned:'scalar_planned051g()'}}
};
async function child(caseName,method){
 const spec=registry[caseName];
 if(!spec||!spec.commands[method])throw Error('Invalid benchmark argument.');
 const root=path.resolve(__dirname,'../../web/dist');
 const manifest=require(path.join(root,'engine-manifest-050.json'));
 vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
 for(const name of manifest.bridgeOrder){
   if(name==='session'){
     require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
     require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
     require(path.join(__dirname,'../geometry-v0.51f/geometry-051f-experimental.js'));
     require(path.join(__dirname,'geometry-051g-experimental.js'));
   }
   require(path.join(root,name+'.js'));
 }
 const wasm=fs.readFileSync(path.join(root,'vendor/symengine.wasm'));
 const m=await SymEngineModule({wasmBinary:wasm});
 const k=new TensorKernel(m);
 k.run(spec.metric+';');
 const memoryBefore=process.memoryUsage();
 let calls=0,bytesSent=0,maxRequest=0;
 const backend=k.call.bind(k);
 k.call=(op,...args)=>{
   calls++;
   for(const a of args)if(typeof a==='string'){bytesSent+=a.length;maxRequest=Math.max(maxRequest,a.length);}
   return backend(op,...args);
 };
 const start=performance.now();
 const result=k.run(spec.commands[method]+';').at(-1).value;
 const coldMs=performance.now()-start,coldCalls=calls;
 const snapshot=process.memoryUsage();
 const warmStart=performance.now();
 const warmResult=k.run(spec.commands[method]+';').at(-1).value;
 const warmMs=performance.now()-warmStart;
 const stats=k.geometry&&typeof k.plannerInfo051g==='function'?k.plannerInfo051g():null;
 const wasmBytes=m.HEAPU8?.buffer?.byteLength??null;
 console.log(JSON.stringify({
  case:caseName,method,command:spec.commands[method],cold_ms:coldMs,warm_ms:warmMs,
  cold_calls:coldCalls,warm_calls:calls-coldCalls,
  backend_request_chars:bytesSent,max_backend_request_chars:maxRequest,
  result_length:String(result).length,identical_warm:result===warmResult,
  rss_bytes:snapshot.rss,js_heap_bytes:snapshot.heapUsed,
  delta_heap_bytes:snapshot.heapUsed-memoryBefore.heapUsed,
  wasm_linear_memory_bytes:wasmBytes,geometry_plan:stats
 }));
}
function master(){
 const options=new Set(process.argv.slice(2));
 const cases=['sphere','schwarzschild','flrw','offdiag2d'];
 if(options.has('--extended'))cases.push('vaidya');
 if(options.has('--kerr'))cases.push('kerr_rtt');
 if(options.has('--kerr-scalar'))cases.push('kerr_scalar');
 const repeats=options.has('--once')?1:3;
 const timeout=options.has('--kerr-scalar')?60000:options.has('--kerr')?35000:25000;
 const results=[],modes=['baseline','direct','trace','planned'];
 for(const name of cases)for(const method of modes){
   const trials=[];
   for(let i=0;i<repeats;i++){
     const started=performance.now();
     const proc=spawnSync(process.execPath,[
       '--max-old-space-size=512',__filename,'--worker',name,method
     ],{encoding:'utf8',timeout,maxBuffer:3*1024*1024});
     if(proc.error||proc.status!==0){
       trials.push({failure:proc.error?.code==='ETIMEDOUT'?'timeout':proc.signal?
         'terminated '+proc.signal:'error',error:String(proc.error||proc.stderr||'exit '+proc.status).slice(0,1000),
         elapsed_ms:performance.now()-started});
     }else{
       try{
         const result=JSON.parse(proc.stdout.trim().split('\n').at(-1));
         trials.push(result);
       }catch(e){trials.push({failure:'invalid output',error:String(e)})}
     }
   }
   const passed=trials.filter(t=>!t.failure);
   const durations=passed.map(t=>t.cold_ms).sort((a,b)=>a-b);
   const median=durations.length?durations[Math.floor(durations.length/2)]:null;
   results.push({case:name,method,median_cold_ms:median,successful:passed.length,
     attempts:trials.length,trials});
   console.log(name.padEnd(16),method.padEnd(9),
     median===null?'FAILED':median.toFixed(1)+' ms',
     passed.length+'/'+repeats,'successful');
 }
 const report={created_at:new Date().toISOString(),
   methodology:'Independent cold Node processes with real frozen WASM. Failure is not a mathematical result. Result equivalence is tested separately.',
   repeats,timeout_ms:timeout,results};
 const outfile=path.join(process.cwd(),'tensoria-051g-local-benchmarks.json');
 fs.writeFileSync(outfile,JSON.stringify(report,null,2));
 console.log('Results: '+outfile);
 if(results.some(r=>r.successful===0))process.exitCode=1;
}
if(process.argv[2]==='--worker')
 child(process.argv[3],process.argv[4]).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
else master();
