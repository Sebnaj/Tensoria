'use strict';
const path=require('node:path'),{spawn}=require('node:child_process');
function evaluate(cells,{seconds=80}={}){
 const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
 return new Promise((resolve,reject)=>{
  const processRef=spawn(process.execPath,[bridge]),rows=[],errors={},timeout=setTimeout(()=>done(new Error('Timed out')),seconds*1000);
  let buffer='',ended=false;
  function done(err,value){if(ended)return;ended=true;clearTimeout(timeout);processRef.kill();if(err)reject(err);else resolve(value);}
  processRef.on('error',done);
  processRef.stdout.on('data',chunk=>{
   buffer+=chunk;
   while(buffer.includes('\n')){
    const i=buffer.indexOf('\n'),line=buffer.slice(0,i);buffer=buffer.slice(i+1);
    let data;try{data=JSON.parse(line)}catch(e){done(e);return}
    if(data.type==='fatal'){done(Error(data.error));return}
    if(data.type==='ready')processRef.stdin.write(JSON.stringify({id:'v037',type:'runAll',cells:cells.map((source,i)=>({id:'r'+i,source}))})+'\n');
    if(data.id==='v037'){
     if(!data.ok){done(Error(data.error));return}
     for(const output of data.outputs||[]){
      if(output.error)errors[output.index]=output.error;
      else rows[output.index]=output.results?.at(-1)?.value;
     }
     rows.errors=errors;
     rows.halted=!!data.halted;
     done(null,rows);
    }
   }
  });
  processRef.on('exit',code=>{if(!ended)done(Error('Bridge terminated '+code));});
 });
}
module.exports={evaluate};
