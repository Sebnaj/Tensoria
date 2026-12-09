'use strict';
// Bounded 0.51k real-SymEngine regression. Only an isolated native preview is
// modified; no stable source, installer or DMG is touched.
const fs=require('node:fs'),path=require('node:path');
const cp=require('node:child_process'),assert=require('node:assert/strict');
const base=require('../macos-v0.51j/build.cjs');
const root=path.resolve(__dirname,'../..');
const engine=path.join(base.to,'TensorWorksheetMac/Resources/Engine');
const bridge=path.join(engine,'bridge.cjs');
fs.copyFileSync(path.join(__dirname,'factor-051k-experimental.js'),path.join(engine,'factor-051k.js'));
const before=fs.readFileSync(bridge,'utf8');
const needle="'canonical-051j','session'";
assert.equal(before.split(needle).length-1,1,'Expected canonical layer in bridge');
fs.writeFileSync(bridge,before.replace(needle,"'canonical-051j','factor-051k','session'"));
cp.execFileSync(process.execPath,['--check',path.join(engine,'factor-051k.js')]);

function execute(sources,limit=25000){
 return new Promise((resolve,reject)=>{
  const child=cp.spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
  let buffer='',stderr='',settled=false;
  const done=(err,value)=>{
   if(settled)return;settled=true;clearTimeout(timer);child.kill();
   err?reject(err):resolve(value);
  };
  const timer=setTimeout(()=>done(Error('TIMED OUT '+sources.map(x=>x.slice(0,70)).join('; '))),limit);
  child.on('error',done);
  child.stderr.on('data',c=>{stderr+=c;});
  child.stdout.on('data',c=>{
   buffer+=c;
   while(buffer.includes('\n')){
    const pos=buffer.indexOf('\n'),line=buffer.slice(0,pos);buffer=buffer.slice(pos+1);
    let msg;try{msg=JSON.parse(line);}catch(e){done(e);return;}
    if(msg.type==='fatal'){done(Error(msg.error));return;}
    if(msg.type==='ready'){
     child.stdin.write(JSON.stringify({id:'k',type:'runAll',cells:sources.map((source,i)=>({id:'c'+i,kind:'calculation',source}))})+'\n');
    }else if(msg.id==='k'){
     if(!msg.ok||msg.halted)done(Error('Cell execution failed: '+JSON.stringify({error:msg.error,failedIndex:msg.failedIndex,failures:(msg.outputs||[]).filter(x=>x.error).map(x=>({index:x.index,error:x.error}))})+'\n'+stderr));
     else done(null,msg.outputs);
    }
   }
  });
 });
}
const val=(out,i)=>out[i]?.results?.at(-1)?.value;
async function main(){
 const sphere=await execute(['loadmetric(sphere2);','geometry_mode051k(on);','R := RicciScalar();','trigsimp(R-2);','normal(R-2);']);
 console.log('Two-sphere Ricci scalar:',val(sphere,2));
 console.log('Trigonometric residual:',val(sphere,3));
 console.log('Normal residual:',val(sphere,4));
 assert(val(sphere,3)==='0'||val(sphere,4)==='0','Two-sphere scalar equivalence to 2 must be provable exactly');
 console.log('PASS real SymEngine two-sphere scalar');

 const formula='(-1/2)*DD(r)^2*diff(S(r,theta),r)/S(r,theta)^3'+
   '+(1/2)*DD(r)*diff(DD(r),r)/S(r,theta)^2'+
   '+(1/2)*a^2*sin(theta)^2*DD(r)*diff(S(r,theta),r)/S(r,theta)^3';
 const sample=await execute([
  'difalias([r,theta],S); difalias(r,DD);',
  'metric([r,theta],[[S(r,theta)/DD(r),0],[0,S(r,theta)]]);',
  'geometry_mode051k(on);',
  'X := '+formula+';',
  'Y := factorcompact051k(X);',
  'normal(X-Y);',
  'geometry_stats051k();'
 ]);
 assert.equal(val(sample,5),'0','Factorization must be an exact algebraic identity');
 const compact=val(sample,4),unfactored=val(sample,3);
 console.log('Factor input',unfactored); console.log('Factor output',compact); console.log('Factor status',val(sample,6));
 assert(compact.length<unfactored.length,'Factored expression must be shorter');
 assert(compact.includes('DD')&&compact.includes('S'),'Auxiliary functions must remain symbolic');
 console.log('PASS exact Kerr Christoffel algebra; characters',unfactored.length,'->',compact.length);
 console.log('Factor stats:',val(sample,6));

 const diagnostic=await execute([
  'difalias([r,theta],S); difalias(r,DD);',
  'metric([r,theta],[[S(r,theta)/DD(r),0],[0,S(r,theta)]]);',
  'eqS := S(r,theta)=r^2+a^2*cos(theta)^2;',
  'eqDD := DD(r)=r^2-2*M*r+a^2;',
  'geometry_mode051k(on);',
  'geometry_definitions051k([eqS,eqDD]);',
  'christoffel(1,1,1);',
  'geometry_stats051k();'
 ]);
 const gamma=val(diagnostic,6);
 assert(gamma && !/diff\((S|DD)\(/.test(gamma),'Auxiliary first derivatives should be replaced: '+gamma);
 assert(gamma.includes('S')&&gamma.includes('DD'),'Auxiliary base functions must remain compact: '+gamma);
 console.log('PASS definition-aware derivative',gamma);
 console.log('PASS real SymEngine 0.51k bounded regression');
 if(process.argv.includes('--kerr')){
  const kerr=[
   'difalias([r,theta],S); difalias(r,DD);',
   'metric([t,r,theta,phi],['+
     '[-(DD(r)-a^2*sin(theta)^2)/S(r,theta),0,0,-2*M*a*r*sin(theta)^2/S(r,theta)],'+
     '[0,S(r,theta)/DD(r),0,0],'+
     '[0,0,S(r,theta),0],'+
     '[-2*M*a*r*sin(theta)^2/S(r,theta),0,0,'+
     'sin(theta)^2*((r^2+a^2)^2-a^2*DD(r)*sin(theta)^2)/S(r,theta)]]);',
   'eqS := S(r,theta)=r^2+a^2*cos(theta)^2;',
   'eqDD := DD(r)=r^2-2*M*r+a^2;',
   'geometry_mode051k(on);',
   'geometry_definitions051k([eqS,eqDD]);',
   'ricci(1,1);'
  ];
  const started=performance.now();
  try{
    const outputs=await execute(kerr,30000);
    const result=val(outputs,6);
    console.log('KERR 4D R_tt result:',result,'ms:',Math.round(performance.now()-started));
    assert.equal(result,'0','Kerr Ricci(1,1) must evaluate exactly to zero');
    console.log('PASS exact Kerr Ricci(1,1)');
  }catch(e){
    console.error('KERR 4D NOT VERIFIED:',e.stack||e);
    throw e;
  }
 }
}
main().catch(e=>{console.error(e.stack||String(e));process.exitCode=1;});
