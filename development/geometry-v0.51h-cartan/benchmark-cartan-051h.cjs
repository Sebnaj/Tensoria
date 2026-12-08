'use strict';
/* Cartan vs coordinate curvature, independent Node processes.
 * Run locally; no GitHub Actions:
 *   node development/geometry-v0.51h-cartan/benchmark-cartan-051h.cjs --once
 *   node development/geometry-v0.51h-cartan/benchmark-cartan-051h.cjs --once --kerr
 * Kerr tests are intentionally bounded; timeout/crash != successful result.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks');
const suite={
 polar:{
  setup:'dim := 2; coord := (r,phi);',
  metric:'metric([r,phi],[1,r^2])',
  frame:'cartan_define051h([[1,0],[0,r]],[1,1])',
  coordinate:'RicciScalar()',cartan:'cartan_scalar051h()',
  expected:'0'},
 sphere:{
  setup:'dim := 2; coord := (theta,phi);',
  metric:'metric([theta,phi],[1,sin(theta)^2])',
  frame:'cartan_define051h([[1,0],[0,sin(theta)]],[1,1])',
  coordinate:'RicciScalar()',cartan:'cartan_scalar051h()',
  expected:'2'},
 curved_offdiagonal:{
  setup:'dim := 2; coord := (t,x);',
  metric:'metric([t,x],[[1,t],[t,4+t^2]])',
  frame:'cartan_define051h([[1,t],[0,2]],[1,1])',
  coordinate:'RicciScalar()',cartan:'cartan_scalar051h()',
  expected:'-1/2'},
 kerr:{
  setup:'dim := 4; coord := (t,r,theta,phi);',
  metric:'loadmetric(kerr)',
  frame:(()=>{
   const sig='(r^2+a^2*cos(theta)^2)',del='(r^2-2*M*r+a^2)';
   const A='sqrt('+del+'/'+sig+')',B='sin(theta)/sqrt('+sig+')';
   return 'cartan_define051h([['+A+',0,0,-a*sin(theta)^2*'+A+
    '],[0,sqrt('+sig+'/'+del+'),0,0],[0,0,sqrt('+sig+'),0],[-a*'+B+
    ',0,0,(r^2+a^2)*'+B+']],[-1,1,1,1])';
  })(),
  coordinate:'ricci(1,1)',cartan:'cartan_ricci051h(1,1)',expected:'0'
 }
};
async function child(name,method){
 const metric=suite[name];if(!metric||!['coordinate','cartan'].includes(method))throw Error('Invalid benchmark');
 const root=path.resolve(__dirname,'../../web/dist');
 const manifest=require(path.join(root,'engine-manifest-050.json'));
 vm.runInThisContext(fs.readFileSync(path.join(root,'vendor/symengine.js'),'utf8'));
 for(const file of manifest.bridgeOrder){
  if(file==='session'){
   require(path.join(__dirname,'../geometry-v0.51d/geometry-051d-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51e/geometry-051e-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51f/geometry-051f-experimental.js'));
   require(path.join(__dirname,'../geometry-v0.51g/geometry-051g-experimental.js'));
   require(path.join(__dirname,'cartan-051h-experimental.js'));
  }
  require(path.join(root,file+'.js'));
 }
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'vendor/symengine.wasm'))});
 const kernel=new TensorKernel(m),run=x=>kernel.run(x+';').at(-1).value;
 kernel.run(metric.setup);
 const beginSetup=performance.now();
 run(metric[method==='cartan'?'frame':'metric']);
 const setupMs=performance.now()-beginSetup;
 const memBefore=process.memoryUsage();
 let calls=0,requestChars=0;
 const old=kernel.call.bind(kernel);
 kernel.call=(name,...args)=>{calls++;requestChars+=args.filter(v=>typeof v==='string').reduce((n,v)=>n+v.length,0);return old(name,...args);};
 const begin=performance.now();
 const actual=run(metric[method]),calcMs=performance.now()-begin;
 const beforeVerification=calls;
 // Mathematical verification is deliberately measured separately from
 // calculation time; failure to prove exact equality is not a pass.
 let residual,error=null;
 try{residual=kernel.rational('('+actual+')-('+metric.expected+')');}
 catch(e){error=String(e.message||e);}
 const memory=process.memoryUsage();
 console.log(JSON.stringify({case:name,method,setup_ms:setupMs,calculation_ms:calcMs,
  symbolic_calls:beforeVerification,request_chars:requestChars,result_chars:String(actual).length,
  verified:residual==='0',verification_error:error,
  residual_preview:residual==='0'?'0':String(residual||'').slice(0,180),
  rss_bytes:memory.rss,heap_bytes:memory.heapUsed,
  heap_delta_bytes:memory.heapUsed-memBefore.heapUsed,
  wasm_linear_bytes:m.HEAPU8?.buffer?.byteLength??null,
  cartan_stats:method==='cartan'?kernel._diagnostics051h():null}));
}
function parent(){
 const opts=new Set(process.argv.slice(2)),repeats=opts.has('--once')?1:3;
 const names=['polar','sphere','curved_offdiagonal'];
 if(opts.has('--kerr'))names.push('kerr');
 const results=[];
 for(const name of names)for(const method of ['coordinate','cartan']){
  const trials=[];
  for(let i=0;i<repeats;i++){
   const maxMs=name==='kerr'?60000:20000;
   const r=spawnSync(process.execPath,['--max-old-space-size=512',__filename,'--worker',name,method],
     {encoding:'utf8',timeout:maxMs,maxBuffer:2*1024*1024});
   if(r.status!==0||r.error){
    trials.push({failure:r.error?.code==='ETIMEDOUT'?'TIMEOUT':r.signal?'SIGNAL':'ERROR',
      detail:String(r.error||r.stderr||r.status).slice(0,400)});
   }else{
    try{trials.push(JSON.parse(r.stdout.trim().split('\n').at(-1)));}
    catch(e){trials.push({failure:'BAD_OUTPUT',detail:String(e)})}
   }
  }
  const passed=trials.filter(x=>!x.failure&&x.verified);
  const times=passed.map(x=>x.calculation_ms).sort((a,b)=>a-b);
  const median=times.length?times[Math.floor(times.length/2)]:null;
  results.push({case:name,method,median_ms:median,valid:passed.length,attempts:trials.length,trials});
  console.log(name,method,median===null?'NOT VERIFIED':median.toFixed(1)+' ms',
    passed.length+'/'+trials.length+' exact passes');
 }
 const dest=path.join(process.cwd(),'tensoria-cartan-051h-benchmark.json');
 fs.writeFileSync(dest,JSON.stringify({generated:new Date().toISOString(),results},null,2));
 console.log('Wrote '+dest);
 if(results.some(x=>x.valid===0))process.exitCode=1;
}
if(process.argv[2]==='--worker')child(process.argv[3],process.argv[4])
 .catch(err=>{console.error(err.stack||err);process.exitCode=1});
else parent();
