'use strict';
const {spawn}=require('node:child_process'),path=require('node:path');
async function evaluate(cells,{baseline=false,timeoutMs=120000}={}){
 const bridge=baseline
  ?path.resolve(__dirname,'../../macos/TensorWorksheetMac/Resources/Engine/bridge.cjs')
  :path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
  let buf='',errText='',done=false;
  const timeout=setTimeout(()=>finish(Error('Bridge timeout: '+errText)),timeoutMs);
  function finish(err,value){if(done)return;done=true;clearTimeout(timeout);child.kill();err?reject(err):resolve(value);}
  child.on('error',finish);child.stderr.on('data',x=>errText+=String(x));
  child.stdout.on('data',part=>{
   buf+=String(part);
   while(buf.includes('\n')){
    const i=buf.indexOf('\n'),line=buf.slice(0,i);buf=buf.slice(i+1);
    let item;try{item=JSON.parse(line)}catch(err){finish(err);return;}
    if(item.type==='fatal'){finish(Error(item.error));return;}
    if(item.type==='ready'){
     child.stdin.write(JSON.stringify({id:'test038',type:'runAll',
      cells:cells.map((source,i)=>({id:'c038-'+i,source}))})+'\n');
    }
    if(item.id==='test038')finish(item.ok?null:Error(item.error),item);
   }
  });
 });
}
module.exports={evaluate};
