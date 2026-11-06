'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function evaluate(source){return new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[bridge]),timer=setTimeout(()=>{child.kill();reject(Error('timeout'));},90000);
 let buf='';child.stdout.on('data',d=>{buf+=d;let p;while((p=buf.indexOf('\n'))>=0){const o=JSON.parse(buf.slice(0,p));buf=buf.slice(p+1);if(o.type==='ready')child.stdin.write(JSON.stringify({type:'runAll',id:'one',cells:[{id:'a',source}]})+'\n');if(o.id==='one'){clearTimeout(timer);child.kill();resolve(o.outputs[0]);}}});child.on('error',reject);
});}
(async()=>{
 const good='dim := 2; coord := (x,y); T{_a _b} := [[1,2],[2,3]]; checksymmetry(T,1,2);';
 const a=await evaluate(good);assert.ok(!a.error,a.error);assert.match(a.results.at(-1).value,/checked symmetric/i);console.log('PASS symmetric tensor verified');
 const b=await evaluate('dim := 2; coord := (x,y); T{_a _b} := [[0,3],[-3,0]]; checkantisymmetry(T,1,2);');assert.match(b.results.at(-1).value,/checked antisymmetric/i);console.log('PASS antisymmetric tensor verified');
 const c=await evaluate('dim := 2; coord := (x,y); T{_a _b} := [[1,2],[3,4]]; checksymmetry(T,1,2);');assert.match(c.error,/not symmetric/);console.log('PASS invalid symmetry rejected');
 const d=await evaluate('dim := 2; coord := (x,y); metric([[2,0],[0,3]]); T{^a _b} := [[2,0],[0,3]]; T{^a ^b};');assert.ok(!d.error,d.error);assert.match(d.results.at(-1).value,/\[\[1, 0\], \[0, 1\]\]/);console.log('PASS automatic raising using inverse metric',d.results.at(-1).value);
 const e=await evaluate('dim := 2; coord := (x,y); metric([1,1]); checkbianchi();');assert.ok(!e.error,e.error);assert.match(e.results.at(-1).value,/First algebraic Bianchi identity verified/);console.log('PASS flat Bianchi');
 const f=await evaluate('dim := 2; coord := (r,theta); metric([1,sin(r)^2]); checkbianchi();'); assert.ok(!f.error,f.error);console.log('PASS curved first Bianchi');
})().catch(e=>{console.error(e);process.exitCode=1;});
