'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');

function execute(source,timeoutMs=90000){
 return new Promise((resolve,reject)=>{
  let buf='',errorText='',completed=false;
  const process=spawn(process.argv[0],[bridge],{stdio:['pipe','pipe','pipe']});
  const timer=setTimeout(()=>finish(new Error('Preset timed out: '+source+'\n'+errorText)),timeoutMs);
  function finish(err,result){
   if(completed)return;completed=true;clearTimeout(timer);process.kill();
   err?reject(err):resolve(result);
  }
  process.on('error',finish);
  process.stderr.on('data',chunk=>errorText+=String(chunk));
  process.stdout.on('data',chunk=>{
   buf+=String(chunk);
   while(buf.includes('\n')){
    const cut=buf.indexOf('\n'),line=buf.slice(0,cut);buf=buf.slice(cut+1);
    let msg;try{msg=JSON.parse(line);}catch(e){finish(e);return;}
    if(msg.type==='fatal'){finish(new Error(msg.error));return;}
    if(msg.type==='ready')process.stdin.write(JSON.stringify({
      id:'metric041',type:'runAll',cells:[{id:'metric-test',kind:'calculation',source}]
    })+'\n');
    if(msg.id==='metric041')finish(null,msg);
   }
  });
 });
}

(async()=>{
 const menu=await execute('listmetrics()');
 assert.equal(menu.halted,false,JSON.stringify(menu.outputs));
 const available=menu.outputs[0].results.at(-1).value;
 const cases=[
  {name:'szekeresszafron',coordinates:['t','z','x','y'],requirements:{'1,1':['alpha','exp'],'2,2':['beta','exp']}},
  {name:'szekeresI',coordinates:['t','z','x','y'],requirements:{'1,1':['Phi','k(z)','P(z)','S(z)'],'2,2':['Phi','S(z)']}},
  {name:'szekeresII',coordinates:['t','z','x','y'],requirements:{'1,1':['lambda','Phi','U(z)'],'2,2':['Phi','k0']}},
  {name:'ltb',coordinates:['t','r','theta','phi'],requirements:{'1,1':['R','k(r)'],'2,2':['R']}},
  {name:'kerr',coordinates:['t','r','theta','phi'],requirements:{'0,3':['M','a','r'],'1,1':['M','a'],'3,0':['M','a']}},
  {name:'vaidya',coordinates:['v','r','theta','phi'],requirements:{'0,0':['M(v)','r'],'0,1':['1'],'1,0':['1'],'1,1':['0']}}
 ];
 for(const test of cases){
  assert.ok(available.includes(test.name),'Missing built-in catalog entry: '+test.name);
  const result=await execute('loadmetric('+test.name+');fieldcomponents(g)',90000);
  assert.equal(result.ok,true,test.name+': '+JSON.stringify(result));
  assert.equal(result.halted,false,test.name+': '+JSON.stringify(result.outputs));
  assert.equal(result.metric.dimension,4,test.name);
  assert.deepEqual(result.metric.coordinates,test.coordinates,test.name);
  assert.equal(result.metric.matrix.length,4);
  assert.ok(result.metric.matrix.every(row=>row.length===4),test.name);
  assert.equal(result.metric.matrix[0][0].startsWith('-')||test.name==='vaidya',true,test.name+': negative metric time term');
  assert.ok(result.outputs[0].results.at(-1).latex.includes('\\begin{pmatrix}'),test.name+' must render as a native matrix');
  for(const [indices,parts] of Object.entries(test.requirements)){
   const [i,j]=indices.split(',').map(Number);
   const cell=result.metric.matrix[i][j];
   for(const part of parts)assert.ok(cell.includes(part),test.name+' g['+i+','+j+'] lacks '+part+': '+cell);
  }
  if(test.name==='vaidya'){
   assert.equal(result.metric.matrix[0][1],'1');
   assert.equal(result.metric.matrix[1][0],'1');
   assert.equal(result.metric.matrix[1][1],'0');
   assert.equal(result.metric.diagonal,false);
  }
  if(test.name==='kerr'){
   assert.equal(result.metric.diagonal,false);
   assert.equal(result.metric.matrix[0][3],result.metric.matrix[3][0]);
  }
  if(test.name==='szekeresszafron'){
   assert.equal(result.metric.matrix[0][0],'-1');
   assert.equal(result.metric.matrix[2][2],result.metric.matrix[3][3]);
  }
  if(test.name==='szekeresII')assert.equal(result.metric.matrix[2][2],result.metric.matrix[3][3]);
  console.log('PASS built-in '+test.name+' 4x4, dependencies, and matrix rendering');
 }
 console.log('PASS all 6 v0.41 GR metric presets');
})().catch(error=>{console.error(error.stack||String(error));process.exitCode=1;});
