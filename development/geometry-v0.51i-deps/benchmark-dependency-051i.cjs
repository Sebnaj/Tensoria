'use strict';
/* Tensoria 0.51i: old vs opt-in dependency cache, REAL frozen WASM.
 * NO GitHub Actions. Each trial is an independent Node process.
 * node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once
 * node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once --kerr
 * node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once --kerr-scalar
 * node development/geometry-v0.51i-deps/benchmark-dependency-051i.cjs --once --kretschmann
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const cases={
 sphere_scalar:{metric:'loadmetric(sphere2)',cmd:'RicciScalar()',expected:'2'},
 sphere_riemann:{metric:'loadmetric(sphere2)',cmd:'riemann(1,2,1,2)',expected:'sin(theta)^2'},
 schwarzschild_ricci:{metric:'loadmetric(schwarzschild)',cmd:'ricci(1,1)',expected:'0'},
 schwarzschild_scalar:{metric:'loadmetric(schwarzschild)',cmd:'RicciScalar()',expected:'0'},
 flrw_scalar:{metric:'loadmetric(flrwflat)',cmd:'RicciScalar()',expected:'6*diff(a(t),t,t)/a(t)+6*diff(a(t),t)^2/a(t)^2'},
 offdiag2d_scalar:{metric:'metric([t,x],[[1,t],[t,2+t^2]])',cmd:'RicciScalar()',expected:'-1'},
 kerr_rtt:{metric:'loadmetric(kerr)',cmd:'ricci(1,1)',expected:'0'},
 kerr_scalar:{metric:'loadmetric(kerr)',cmd:'RicciScalar()',expected:'0'},
 kerr_kretschmann:{metric:'loadmetric(kerr)',cmd:'kretschmann()',expected:
  '48*M^2*(r^6-15*a^2*r^4*cos(theta)^2+15*a^4*r^2*cos(theta)^4-a^6*cos(theta)^6)/(r^2+a^2*cos(theta)^2)^6'}
};
async function worker(caseName,mode){
 const spec=cases[caseName];
 if(!spec||!['legacy','dependency'].includes(mode))throw Error('Invalid benchmark request');
 const root=path.resolve(__dirname,'../../web/dist');
 const manifest=require(path.join(root,'engine-manifest-050.json'));
 vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
 for(const name of manifest.bridgeOrder){
  if(name==='session'){
   require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51f/geometry-051f-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51g/geometry-051g-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51h-cartan/cartan-051h-experimental.js'));
   require(path.join(__dirname,'dependency-051i-experimental.js'));
  }
  require(path.join(root,name+'.js'));
 }
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
 const k=new TensorKernel(m),run=x=>k.run(x+';').at(-1).value;
 run(spec.metric);
 if(mode==='dependency')run('geometry_mode051i(on)');
 let casCalls=0,charsSent=0,largestRequest=0;
 const backend=k.call.bind(k);
 k.call=(op,...args)=>{
  casCalls++;
  for(const a of args)if(typeof a==='string'){
   charsSent+=a.length;largestRequest=Math.max(largestRequest,a.length);
  }
  return backend(op,...args);
 };
 const before=process.memoryUsage(),started=performance.now();
 const output=run(spec.cmd);
 const cold=performance.now()-started,coldCalls=casCalls;
 const after=process.memoryUsage();
 const warmStart=performance.now(),again=run(spec.cmd);
 const warm=performance.now()-warmStart;
 const snapshot={case:caseName,mode,command:spec.cmd,
  cold_ms:cold,warm_ms:warm,backend_calls:coldCalls,request_chars:charsSent,
  largest_request_chars:largestRequest,expression_chars:output.length,
  warm_identical:output===again,wasm_linear_bytes:m.HEAPU8?.buffer?.byteLength??null,
  rss_bytes:after.rss,js_heap_bytes:after.heapUsed,
  delta_heap_bytes:after.heapUsed-before.heapUsed,
  cache:mode==='dependency'?k._stats051i():null};
 // Exact equivalence is measured separately, outside the timed section.
 try{
  const residual=k.rational('('+output+')-('+spec.expected+')');
  snapshot.exact_residual=residual.length>180?residual.slice(0,180):residual;
  snapshot.exact_verified=residual==='0';
 }catch(e){snapshot.exact_verified=false;snapshot.verification_error=String(e).slice(0,300);}
 console.log(JSON.stringify(snapshot));
}
function parent(){
 const opts=new Set(process.argv.slice(2)),repeats=opts.has('--once')?1:3;
 const casesToRun=['sphere_scalar','sphere_riemann','schwarzschild_ricci',
  'schwarzschild_scalar','flrw_scalar','offdiag2d_scalar'];
 if(opts.has('--kerr'))casesToRun.push('kerr_rtt');
 if(opts.has('--kerr-scalar'))casesToRun.push('kerr_scalar');
 if(opts.has('--kretschmann'))casesToRun.push('kerr_kretschmann');
 const results=[];
 for(const id of casesToRun)for(const mode of ['legacy','dependency']){
  const trials=[];
  for(let t=0;t<repeats;t++){
   const timeoutMs=id.startsWith('kerr')?60000:25000;
   const p=spawnSync(process.execPath,['--max-old-space-size=512',__filename,
     '--worker',id,mode],{timeout:timeoutMs,encoding:'utf8',maxBuffer:2*1024*1024});
   if(p.error||p.status!==0){
    trials.push({failure:p.error?.code==='ETIMEDOUT'?'timeout':p.signal?'signal':'error',
      message:String(p.error||p.stderr||p.status).slice(0,500)});
   }else{
    try{trials.push(JSON.parse(p.stdout.trim().split('\n').at(-1)))}
    catch(e){trials.push({failure:'invalid worker output',message:String(e)})}
   }
  }
  const successes=trials.filter(x=>!x.failure&&x.exact_verified);
  const times=successes.map(x=>x.cold_ms).sort((a,b)=>a-b);
  const median=times.length?times[Math.floor(times.length/2)]:null;
  results.push({case:id,mode,verified:successes.length,attempts:repeats,
    median_cold_ms:median,trials});
  console.log(id.padEnd(23),mode.padEnd(10),
    median===null?'NOT VERIFIED':median.toFixed(2)+' ms',
    successes.length+'/'+repeats,'exact verified');
 }
 const target=path.join(process.cwd(),'tensoria-051i-coordinate-benchmark.json');
 fs.writeFileSync(target,JSON.stringify({created_at:new Date().toISOString(),
  methodology:'Independent cold Node/WASM processes; exact oracle checked after timing. Memory failure is reported, never treated as zero.',
  results},null,2));
 console.log('Wrote '+target);
 if(results.some(r=>r.verified===0))process.exitCode=1;
}
if(process.argv[2]==='--worker')worker(process.argv[3],process.argv[4])
 .catch(e=>{console.error(e.stack||e);process.exitCode=1});
else parent();
