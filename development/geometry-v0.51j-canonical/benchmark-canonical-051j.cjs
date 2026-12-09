'use strict';
/* Fair three-way cold-process benchmark, no GitHub Actions.
 * Same frozen SymEngine WASM and same v0.51c JS base in all modes.
 *
 * node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once
 * node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once --kerr
 * node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once --kerr-scalar
 * node development/geometry-v0.51j-canonical/benchmark-canonical-051j.cjs --once --kretschmann
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const cases={
 sphere:{metric:'loadmetric(sphere2)',calculation:'RicciScalar()',expected:'2'},
 schwarzschild:{metric:'loadmetric(schwarzschild)',calculation:'RicciScalar()',expected:'0'},
 flrw:{metric:'loadmetric(flrwflat)',calculation:'RicciScalar()',
  expected:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
 offdiag2d:{metric:'metric([t,x],[[1,t],[t,2+t^2]])',calculation:'RicciScalar()',expected:'-1'},
 schwarzschild_k:{metric:'loadmetric(schwarzschild)',calculation:'kretschmann()',expected:'48*M^2/r^6'},
 kerr_gamma:{metric:'loadmetric(kerr)',calculation:'christoffel(2,1,1)',
  expected:'M*(r^2-2*M*r+a^2)*(r^2-a^2*cos(theta)^2)/(r^2+a^2*cos(theta)^2)^3'},
 kerr_ricci:{metric:'loadmetric(kerr)',calculation:'ricci(1,1)',expected:'0'},
 kerr_scalar:{metric:'loadmetric(kerr)',calculation:'RicciScalar()',expected:'0'},
 kerr_k:{metric:'loadmetric(kerr)',calculation:'kretschmann()',
  expected:'48*M^2*(r^6-15*a^2*r^4*cos(theta)^2+15*a^4*r^2*cos(theta)^4-a^6*cos(theta)^6)/(r^2+a^2*cos(theta)^2)^6'}
};
async function child(name,mode){
 const spec=cases[name];
 if(!spec||!['legacy','dependency','canonical'].includes(mode))throw Error('Invalid benchmark');
 const dist=path.resolve(__dirname,'../../web/dist');
 const manifest=require(path.join(dist,'engine-manifest-050.json'));
 vm.runInThisContext(fs.readFileSync(path.join(dist,'vendor/symengine.js'),'utf8'));
 for(const file of manifest.bridgeOrder){
  if(file==='session'){
   require(path.join(__dirname,'../geometry-v0.51i-deps/dependency-051i-experimental.js'));
   require(path.join(__dirname,'canonical-051j-experimental.js'));
  }
  require(path.join(dist,file+'.js'));
 }
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(dist,'vendor/symengine.wasm'))});
 const k=new TensorKernel(m),run=s=>k.run(s+';').at(-1).value;
 run(spec.metric);
 if(mode==='dependency')run('geometry_mode051i(on)');
 if(mode==='canonical')run('geometry_mode051j(on)');
 let casCalls=0,sent=0,maxSent=0;
 const orig=k.call.bind(k);
 k.call=(op,...args)=>{
  casCalls++;
  for(const item of args)if(typeof item==='string'){sent+=item.length;maxSent=Math.max(maxSent,item.length);}
  return orig(op,...args);
 };
 const before=process.memoryUsage(),started=performance.now();
 const actual=run(spec.calculation),elapsed=performance.now()-started;
 const after=process.memoryUsage(),coldCalls=casCalls;
 const warmStart=performance.now(),again=run(spec.calculation),warmElapsed=performance.now()-warmStart;
 const record={
  case:name,mode,metric_setup:spec.metric,command:spec.calculation,
  cold_ms:elapsed,warm_ms:warmElapsed,cold_cas_calls:coldCalls,
  backend_sent_chars:sent,max_backend_request_chars:maxSent,
  result_chars:String(actual).length,identical_warm:again===actual,
  rss_bytes:after.rss,js_heap_used_bytes:after.heapUsed,
  heap_delta_bytes:after.heapUsed-before.heapUsed,
  wasm_memory_bytes:m.HEAPU8?.buffer?.byteLength??null,
  dependency_cache:mode==='legacy'?null:k._stats051i(),
  canonical:mode==='canonical'?k._stats051j():null
 };
 // Separate correctness verification so it never contaminates timings.
 try{
  const residual=k.rational('('+actual+')-('+spec.expected+')');
  record.symbolically_verified=residual==='0';
  record.residual_preview=String(residual).slice(0,180);
 }catch(e){
  record.symbolically_verified=false;
  record.verification_error=String(e).slice(0,220);
 }
 console.log(JSON.stringify(record));
}
function parent(){
 const opts=new Set(process.argv.slice(2));
 const repeats=opts.has('--once')?1:3;
 const targets=['sphere','schwarzschild','flrw','offdiag2d'];
 if(opts.has('--extended'))targets.push('schwarzschild_k');
 if(opts.has('--kerr'))targets.push('kerr_gamma','kerr_ricci');
 if(opts.has('--kerr-scalar'))targets.push('kerr_scalar');
 if(opts.has('--kretschmann'))targets.push('schwarzschild_k','kerr_k');
 const unique=[...new Set(targets)],out=[];
 for(const name of unique)for(const mode of ['legacy','dependency','canonical']){
  const trials=[];
  for(let t=0;t<repeats;t++){
   const timeout=name.startsWith('kerr')?60000:25000;
   const p=spawnSync(process.execPath,['--max-old-space-size=512',__filename,
    '--child',name,mode],{encoding:'utf8',timeout,maxBuffer:2*1024*1024});
   if(p.status!==0||p.error){
    trials.push({failure:p.error?.code==='ETIMEDOUT'?'timeout':p.signal?'signal':'error',
      detail:String(p.error||p.stderr||p.status).slice(0,700)});
   }else{
    try{trials.push(JSON.parse(p.stdout.trim().split('\n').at(-1)));}
    catch(e){trials.push({failure:'bad JSON',detail:String(e)});}
   }
  }
  const completed=trials.filter(x=>!x.failure);
  const verified=completed.filter(x=>x.symbolically_verified);
  const ordered=completed.map(x=>x.cold_ms).sort((a,b)=>a-b);
  const median=ordered.length?ordered[Math.floor(ordered.length/2)]:null;
  out.push({name,mode,median_cold_ms:median,
    completed:completed.length,exact_verified:verified.length,attempts:repeats,trials});
  console.log(name.padEnd(20),mode.padEnd(11),
    median===null?'FAILED':median.toFixed(2)+' ms',
    verified.length+'/'+repeats+' exact verified');
 }
 const report=path.join(process.cwd(),'tensoria-051j-local-benchmark.json');
 fs.writeFileSync(report,JSON.stringify({
  created_at:new Date().toISOString(),node:process.version,
  method:'Cold independent processes; runtime and WASM identical across modes; symbolic verification excluded from times.',
  interpretation:'Incomplete proof or timeout must not be presented as zero or a successful speedup.',
  results:out
 },null,2));
 console.log('Saved '+report);
 if(out.some(x=>x.completed===0||x.exact_verified===0))process.exitCode=1;
}
if(process.argv[2]==='--child'){
 child(process.argv[3],process.argv[4]).catch(e=>{console.error(e.stack||e);process.exitCode=1});
}else parent();
