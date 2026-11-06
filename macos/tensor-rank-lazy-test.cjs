'use strict';
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function run(cells, snapshotString) { return new Promise((resolve,reject)=>{
 const p=spawn(process.execPath,[bridge]);let buf='',done=false;
 const timer=setTimeout(()=>{p.kill();reject(Error('Timeout'));},30000);
 p.stderr.on('data',d=>process.stderr.write(d));
 p.stdout.on('data',chunk=>{buf+=chunk;let end;
 while((end=buf.indexOf('\n'))>=0){const line=buf.slice(0,end);buf=buf.slice(end+1);let msg;try{msg=JSON.parse(line);}catch(e){reject(e);return;}
 if(msg.type==='ready'){p.stdin.write(JSON.stringify({id:'rank',type:'runAll',cells,snapshotString})+'\n');}
 else if(msg.id==='rank'&&!done){done=true;clearTimeout(timer);p.kill();resolve(msg);}
 }});p.on('error',reject);
 }); }
(async()=>{
 const cells=[
  {id:'a',source:'dim := 2; coord := (x,y);'},
  {id:'b',source:'V{^a} := [2,3];'},
  {id:'c',source:'Q{^a ^b ^c ^d} := V{^a}*V{^b}*V{^c}*V{^d};'},
  {id:'d',source:'D{^a ^b ^c ^d ^e} := Q{^a ^b ^c ^d}*V{^e};'},
  {id:'e',source:'U{^a ^b ^c ^d ^e ^f} := D{^a ^b ^c ^d ^e}*V{^f};'},
  {id:'f',source:'U{^1 ^1 ^1 ^1 ^1 ^1};'},
  {id:'g',source:'U{^1 ^1 ^1 ^1 ^1 ^2};'},
  {id:'h',source:'U{(^a ^b | ^c ^d ^e ^f |)};'}
 ];
 const out=await run(cells);for(const row of out.outputs||[])console.log(row.index,row.error||row.results?.at(-1)?.value?.slice(0,150));
 assert.ok(out.ok);assert.equal(out.outputs.length,cells.length);assert.ok(out.outputs.every(r=>!r.error));
 assert.match(out.outputs[4].results.at(-1).value,/lazy tensor/);
 assert.equal(out.outputs[5].results.at(-1).value,'64');
 assert.equal(out.outputs[6].results.at(-1).value,'96');
 console.log('PASS rank 5 eager, rank 6 lazy components, symmetrization');
})().catch(e=>{console.error(e);process.exitCode=1;});
