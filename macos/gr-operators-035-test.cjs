'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(cells,opts={}){
 return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[bridge]);let buf='',done=false;
  const timer=setTimeout(()=>end(new Error('Timed out')),(opts.timeout||30000));
  function end(err,obj){if(done)return;done=true;clearTimeout(timer);p.kill();err?reject(err):resolve(obj);}
  p.on('error',end);p.stdout.on('data',chunk=>{
   buf+=chunk;
   while(buf.includes('\n')){const j=buf.indexOf('\n'),line=buf.slice(0,j);buf=buf.slice(j+1);
    let msg;try{msg=JSON.parse(line);}catch(e){end(e);return;}
    if(msg.type==='ready')p.stdin.write(JSON.stringify({id:'t35',type:'runAll',cells:cells.map((source,i)=>({id:'c'+i,source})),...opts})+'\n');
    if(msg.id==='t35')end(null,msg);
   }
  });
 });
}
function result(o,i){assert.equal(o.outputs?.[i]?.error,undefined,JSON.stringify(o.outputs?.[i]));return o.outputs[i].results.at(-1)?.value;}
(async()=>{
 let r=await run(['loadmetric(minkowskicart);','riccisquared();','weylsquared();','dalembertian(t^2-x^2);','checkcontractedbianchi();']);
 assert.equal(result(r,1),'0');assert.equal(result(r,2),'0');assert.equal(result(r,3),'-4');assert.match(result(r,4),/verified/);
 r=await run(['loadmetric(minkowskicart);','divergence(g{^a ^b});']);
 assert.ok(!r.outputs[1].error,JSON.stringify(r.outputs[1]));
 r=await run(['loadmetric(sphere2);','riccisquared();','laplacian(cos(theta));','checkcontractedbianchi();']);
 assert.equal(result(r,1),'2');assert.equal(result(r,2),'-2*cos(theta)');assert.match(result(r,3),/verified/);
 r=await run(['loadmetric(sphere2);','weylsquared();']); assert.match(r.outputs[1].error,/not implemented in 2D/);
 r=await run(['metric([t,x],[-1,1]);','savemetric(flatcustom);','listmetrics();']);
 assert.equal(r.savedMetrics?.length,1);assert.equal(r.savedMetrics[0].name,'flatcustom');assert.ok(result(r,2).includes('flatcustom'));
 r=await run(['metric([t,x],[-1,1]);','savemetric(FLRWFLaT);','2+2;']);
 assert.match(r.outputs[1].error,/already exists/);assert.equal(r.outputs.length,2);assert.equal(r.savedMetrics.length,0);
 r=await run(['metric([t,x],[-1,1]);','savemetric(myfirst);','savemetric(MyFirst);']);
 assert.match(r.outputs[2].error,/already exists/);assert.equal(r.savedMetrics.length,1);
 r=await run(['loadmetric(flrwflat);','savemetric(flrwCopy);']);
 assert.equal(r.savedMetrics.length,1);assert.equal(r.savedMetrics[0].dependencies[0].name,'a');assert.ok(r.savedMetrics[0].metric.includes('a(t)'));
 r=await run(['loadmetric(sphere2);','savemetric(testSphere);']);
 assert.equal(r.savedMetrics.length,1);assert.equal(r.savedMetrics[0].metric.length>5,true);
 r=await run(['loadmetric(schwarzschild);','simplify(weylsquared()-48*M^2/r^6);'],{timeout:90000});assert.equal(result(r,1),'0');
 r=await run(['loadmetric(minkowsskicart);','savemetric(doesNotExist);']);
 assert.equal(r.savedMetrics.length,0);
 console.log('PASS v0.35: curvature invariants, scalar Laplacian, contracted Bianchi, metric saving, duplicate rejection, Execute All stop');
})().catch(e=>{console.error(e);process.exitCode=1;});
