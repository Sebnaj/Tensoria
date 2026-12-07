'use strict';
// One scenario, one fresh real WASM engine. No hosted services or network use.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{performance}=require('node:perf_hooks');
const directory=path.resolve(process.argv[2]||'.'),scenario=process.argv[3];
const dist=path.join(directory,'dist'),manifest=require(path.join(dist,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(dist,'vendor/symengine.js'),'utf8'));
for(const name of manifest.bridgeOrder)require(path.join(dist,name+'.js'));
const metrics={
 sphere:['loadmetric(sphere2)','RicciScalar()'],sphere_K:['loadmetric(sphere2)','kretschmann()'],
 schwarz_R:['loadmetric(schwarzschild)','RicciScalar()'],schwarz_K:['loadmetric(schwarzschild)','kretschmann()'],
 flrw_R:['loadmetric(flrwflat)','RicciScalar()'],flrw_K:['loadmetric(flrwflat)','kretschmann()'],
 vaidya_K:['loadmetric(vaidya)','kretschmann()'],
 rn_K:['metric([t,r,theta,phi],[-(1-2*M/r+Q^2/r^2),1/(1-2*M/r+Q^2/r^2),r^2,r^2*sin(theta)^2])','kretschmann()'],
 curved2_K:['metric([t,x],[[1,t^2],[t^2,2+t^4]])','kretschmann()'],
 kerr_G:['loadmetric(kerr)','christoffel(2,1,1)'],kerr_Rtt:['loadmetric(kerr)','ricci(1,1)'],
 kerr_R:['loadmetric(kerr)','RicciScalar()'],kerr_K:['loadmetric(kerr)','kretschmann()'],
};
(async()=>{
 const commands=metrics[scenario];if(!commands)throw Error('Unknown scenario '+scenario);
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(dist,'vendor/symengine.wasm'))});
 const k=new TensorKernel(m),backend={};const call=k.call;
 k.call=function(name,...args){backend[name]=(backend[name]||0)+1;return call.call(this,name,...args);};
 let setupMs=0,calculationMs=0,last;
 const start=performance.now();last=k.run(commands[0]+';').at(-1);setupMs=performance.now()-start;
 const begin=performance.now();last=k.run(commands[1]+';').at(-1);calculationMs=performance.now()-begin;
 const usage=process.memoryUsage();
 console.log(JSON.stringify({release:manifest.release,scenario,setupMs:+setupMs.toFixed(2),calculationMs:+calculationMs.toFixed(2),
 totalMs:+(setupMs+calculationMs).toFixed(2),rssMiB:+(usage.rss/1048576).toFixed(1),
 backendCalls:Object.values(backend).reduce((a,b)=>a+b,0),expandCalls:backend.expand||0,
 resultLength:String(last.value).length,resultStart:String(last.value).slice(0,180),nonzeroConditions:last.conditions?.length||0}));
})().catch(e=>{console.error(JSON.stringify({scenario,error:e?.message||String(e)}));process.exitCode=1;});
