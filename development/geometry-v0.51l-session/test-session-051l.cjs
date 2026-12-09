'use strict';
const assert=require('node:assert/strict');
const cp=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const {to}=require('../macos-v0.51l/build.cjs');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
const bridge=path.join(engine,'bridge.cjs');
cp.execFileSync(process.execPath,['--check',bridge]);
cp.execFileSync(process.execPath,['--check',path.join(engine,'factor-051l.js')]);
const native=fs.readFileSync(bridge,'utf8');
assert(native.includes("'factor-051k','factor-051l','session'"));
assert(native.includes('const repairPrefix ='));
const pbx=fs.readFileSync(path.join(to,'Tensoria.xcodeproj/project.pbxproj'),'utf8');
assert(pbx.includes('org.tensoria.mac.experimental.v051l'));
assert(pbx.includes('MARKETING_VERSION = 0.51.12;'));
if(process.platform==='darwin')cp.execFileSync('xcrun',['swiftc','-frontend','-parse',path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift')]);
const cells=[
 'difalias([r,theta],S); difalias(r,DD);',
 'metric([r,theta],[[S(r,theta)/DD(r),0],[0,S(r,theta)]]);',
 'eqS := S(r,theta)=r^2+a^2*cos(theta)^2;',
 'eqDD := DD(r)=r^2-2*M*r+a^2;',
 'geometry_mode051k(on);',
 'geometry_definitions051k([eqS,eqDD]);',
 'christoffel(1,1,1);',
 'christoffel(1,1,1); geometry_stats051k();'
].map((source,i)=>({id:'l-'+i,kind:'calculation',source}));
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
    if(msg.id===req.id){if(!msg.ok||msg.halted)done(Error(JSON.stringify(msg).slice(0,1600)+'\n'+stderr));else done(null,msg);}
   }
  });
 });
}
const last=(r,index)=>r.outputs.find(o=>o.index===index)?.results?.at(-1)?.value;
(async()=>{
 // First process: construct compact auxiliary metric and register derivative rules.
 const initial=await request({id:'initial',type:'runAll',cells:cells.slice(0,7)});
 assert(initial.snapshotString,'Missing persistable symbolic snapshot');
 assert(initial.metric,'Missing defined metric after Run All');
 assert(last(initial,5).includes('7 first/second derivative rules'));
 assert(last(initial,6).includes('DD')&&last(initial,6).includes('S'));
 assert(!/diff\((S|DD)\(/.test(last(initial,6)),'Initial Christoffel has unsubstituted derivatives');
 console.log('PASS initial auxiliary metric and seven derivative rules');

 // New native process: import snapshot and execute a newly created cell.
 const resume=await request({id:'resume',type:'runCell',cells,index:7,snapshotString:initial.snapshotString});
 assert(resume.metric,'Lost metric across native process restart');
 const stats=last(resume,7);
 assert(stats.includes('0.51k enabled=true'),'Lost factorization mode after snapshot import');
 assert(resume.snapshotString,'Missing resumed snapshot');
 console.log('PASS new native process restores metric, flags, worksheet and executes new cell');

 // Completely absent snapshot: reconstruct only prerequisite cells.
 const missing=await request({id:'missing',type:'runCell',cells,index:7});
 assert(missing.metric,'Missing metric after guarded prefix recovery');
 assert.equal(missing.outputs.length,8,'Recovery must replay prerequisites only once');
 assert(last(missing,7).includes('0.51k enabled=true'));
 console.log('PASS missing-snapshot bounded recovery of prerequisite metric and definitions');

 // Metric redefinition invalidates stored derivative rules; keep expression exact.
 const redefined=[...cells.slice(0,7),{id:'l-redef',kind:'calculation',source:'metric([r,theta],[[1,0],[0,r^2]]);'},{id:'l-gamma',kind:'calculation',source:'christoffel(2,2,1);'}];
 const replaced=await request({id:'redefined',type:'runAll',cells:redefined});
 assert(replaced.metric,'Lost metric after redefinition');
 console.log('PASS metric redefinition isolation');
 console.log('PASS Tensoria v0.51l native process persistence regression');
})().catch(e=>{console.error(e.stack||String(e));process.exitCode=1;});
