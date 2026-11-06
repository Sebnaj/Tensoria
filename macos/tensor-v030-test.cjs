'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function evaluate(source){return new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[bridge]),timer=setTimeout(()=>{child.kill();reject(Error('timeout'));},60000);let buf='';
 child.stdout.on('data',d=>{buf+=d;let p;while((p=buf.indexOf('\n'))>=0){let o=JSON.parse(buf.slice(0,p));buf=buf.slice(p+1);if(o.type==='ready')child.stdin.write(JSON.stringify({type:'runAll',id:'one',cells:[{id:'a',source}]})+'\n');if(o.id==='one'){clearTimeout(timer);child.kill();resolve(o.outputs[0]);}}});child.on('error',reject);
 });}
(async()=>{
 for(const source of ['g := 5;','g{_a _b} := [[1,0],[0,1]];','dim := 2; coord := (g,y);','dim := 2; coord := (x,y); difalias(x,g);']){let r=await evaluate(source);assert.ok(r.error,source);console.log('PASS reserved g:',source);}
 for(const source of ['dim := 2; coord := (x,y); metric([1,1]); checksymmetry(g,1,2);','dim := 2; coord := (x,y); metric([1,1]); checksymmetry(g,1,2);']){let r=await evaluate(source);assert.ok(!r.error,r.error);assert.match(r.results.at(-1).value,/intrinsic metric symmetry/);console.log('PASS metric symmetry');}
 const check=await evaluate('dim := 2; coord := (x,y); T{_a _b} := [[1,2],[2,1]]; checksymmetry(T,1,2);');assert.ok(!check.error,check.error);assert.match(check.results.at(-1).value,/checked symmetric/);console.log('PASS standalone symmetry check');
 const bad=await evaluate('dim := 2; coord := (x,y); metric([1,1]); checkantisymmetry(g,1,2);');assert.match(bad.error,/not an antisymmetric tensor/);console.log('PASS metric antisymmetry rejected');
 const deferred=await evaluate('dim := 2; coord := (x,y); T{_a _b} := [[1,0],[0,1]]; symmetry(T,1,2);');assert.match(deferred.error,/reserved for the future abstract tensor module/);console.log('PASS abstract declarations disabled in component mode');
})().catch(e=>{console.error(e);process.exitCode=1});
