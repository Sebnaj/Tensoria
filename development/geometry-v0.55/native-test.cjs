'use strict';
const assert=require('node:assert/strict');
const cp=require('node:child_process');
const path=require('node:path');
const {to}=require('./build.cjs');
const bridge=path.join(to,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function request(req,limit=30000){
 return new Promise((resolve,reject)=>{
  const proc=cp.spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
  let buffer='',stderr='',settled=false;
  const done=(err,r)=>{if(settled)return;settled=true;clearTimeout(timer);proc.kill();err?reject(err):resolve(r);};
  const timer=setTimeout(()=>done(Error('Timed out: '+req.id)),limit);
  proc.on('error',e=>done(e));
  proc.stderr.on('data',c=>stderr+=c);
  proc.stdout.on('data',c=>{
   buffer+=c;
   while(buffer.includes('\n')){
    const j=buffer.indexOf('\n'),line=buffer.slice(0,j);buffer=buffer.slice(j+1);
    let msg;try{msg=JSON.parse(line);}catch(e){done(e);return;}
    if(msg.type==='fatal'){done(Error(msg.error));return;}
    if(msg.type==='ready'){proc.stdin.write(JSON.stringify(req)+'\n');continue;}
    if(msg.id===req.id){if(!msg.ok||msg.halted)done(Error(JSON.stringify([msg.failedIndex,msg.error,msg.outputs?.at(-1)?.error]).slice(0,500)+'\n'+stderr));else done(null,msg);}
   }
  });
 });
}
const last=(r,index)=>r.outputs.find(o=>o.index===index)?.results?.at(-1)?.value;

(async()=>{
 const sources=['loadmetric(kerr);','RicciScalar();','ricci(1,1);','riemann(1,2,1,2);','Ricci{_i _j};','Riemann{_i _j _k _l};','riemann(2,3,2,3);','kretschmann();','weylsquared();','riccisquared();','verifygeometry();','limitmetric(a=0);','assume(z,0,5);','refine(abs(z));','clearassumptions();','restart();','metric([x,y],[1,1]);','transformmetric([u,v],[u+v,u-v]);','restart();','loadmetric(kerrnewmands);','RicciScalar();','verifygeometry();','weylsquared();','limitcheck(kerr,Q=0,Lambda=0);','limitcheck(schwarzschild,Q=0,Lambda=0,a=0);','restart();','loadmetric(sphere2);','chartscalar([u,v],[u,2*v]);','RicciScalar();'];
 const cells=sources.map((source,i)=>({id:'k-'+i,kind:'calculation',source}));
 const r=await request({id:'kerr',type:'runAll',cells},90000);
 assert.equal(last(r,1).trim(),'0');
 assert.equal(last(r,2).trim(),'0');
 assert.match(last(r,3),/M/);
 assert(last(r,4));assert.match(last(r,5),/M/);
 const result=sources.map((_,i)=>last(r,i));
 assert.equal(r.outputs.find(o=>o.index===6).results.at(-1).forms055.length,4);
   assert.equal(result[7],result[8]);assert.equal(result[9],'0');assert.equal(result[10],'1');
   assert.equal(result[13],'z');assert.match(result[17],/2.*2/s);
   assert.match(result[20],/Lambda/);assert.equal(result[21],'1');assert.match(result[22],/Q/);
   for(const index of [23,24])assert.equal(result[index],'1');
   assert.equal(result[27],'2');assert.equal(result[28],'2');
 console.log('PASS native bridge Kerr');
})().catch(e=>{console.error(e);process.exitCode=1});

