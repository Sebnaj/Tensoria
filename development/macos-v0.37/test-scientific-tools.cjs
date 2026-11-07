'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const runtime=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
function inspect(){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[runtime]),timeout=setTimeout(()=>done(Error('Inspector timeout')),45000);let buf='',doneFlag=false;
  function done(err,value){if(doneFlag)return;doneFlag=true;clearTimeout(timeout);child.kill();err?reject(err):resolve(value)}
  child.on('error',done);
  child.stdout.on('data',chunk=>{
   buf+=String(chunk);
   while(buf.includes('\n')){
    const end=buf.indexOf('\n'),line=buf.slice(0,end);buf=buf.slice(end+1);
    let data;try{data=JSON.parse(line)}catch(e){done(e);return}
    if(data.type==='ready')child.stdin.write(JSON.stringify({id:'ins',type:'inspect'})+'\n');
    if(data.id==='ins')done(null,data);
   }
  });
 });
}
(async()=>{
 const inspector=await inspect();
 assert.equal(inspector.ok,true);
 assert.ok(inspector.inspection&&typeof inspector.inspection==='object');
 const source=fs.readFileSync(path.join(__dirname,'.preview/TensorWorksheetMac/TensoriaScientificTools.swift'),'utf8');
 for(const marker of ['Algebra Trail','History','Objects','Performance'])
  assert.ok(source.includes(marker),'Missing native scientific tool '+marker);
 assert.ok(source.includes('WorksheetCheckpoint'));
 console.log('PASS checkpoint 04: scientific inspector IPC and native tool surfaces');
})().catch(e=>{console.error(e);process.exitCode=1;});
