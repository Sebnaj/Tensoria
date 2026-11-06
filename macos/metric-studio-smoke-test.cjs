'use strict';
// Run: node metric-studio-smoke-test.cjs
const path = require('node:path');
const {spawn} = require('node:child_process');
const engine=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function evaluate(presets, cells) {
  const p=spawn(process.execPath,[engine]);
  let ready=false, buff='';
  return await new Promise((resolve,reject)=>{
    let finished=false;
    const end=(err,res)=>{if(finished)return;finished=true;p.kill();err?reject(err):resolve(res)};
    p.stderr.on('data',data=>process.stderr.write(data));
    p.on('error',err=>end(err));
    p.stdout.on('data',chunk=>{
      buff+=chunk.toString();
      let index;
      while((index=buff.indexOf('\n'))>=0){
        const json=JSON.parse(buff.slice(0,index));buff=buff.slice(index+1);
        if(json.type==='ready'&&!ready){ready=true;p.stdin.write(JSON.stringify({id:'metric',type:'runAll',cells,presets})+'\n')}
        else if(json.id==='metric')end(null,json);
      }
    });
  });
}
(async()=>{
  const cross={name:'lightcone',label:'Lightcone flat',coordinates:['u','v'],metric:'[[0,1],[1,0]]',dependencies:[]};
  const r=await evaluate([cross],[{id:'a',source:'loadmetric(lightcone);scalar();'}]);
  if(!r.ok||r.outputs[0]?.error||r.outputs[0]?.results?.at(-1)?.value!=='0')throw Error('Non-diagonal lightcone metric failed: '+JSON.stringify(r));
  const variable={name:'varying',label:'Symmetric functions',coordinates:['t','r'],metric:'[[-A(t,r),B(t,r)],[B(t,r),C(t,r)]]',dependencies:[{name:'A',args:['t','r']},{name:'B',args:['t','r']},{name:'C',args:['t','r']}]};
  const s=await evaluate([variable],[{id:'b',source:'loadmetric(varying);'}]);
  if(!s.ok||s.outputs[0]?.error)throw Error('Function-valued non-diagonal metric failed: '+JSON.stringify(s));
  console.log('PASS: symmetric non-diagonal metric, non-diagonal scalar curvature, and arbitrary function components.');
})().catch(e=>{console.error(e);process.exitCode=1});
