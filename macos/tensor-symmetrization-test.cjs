'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
async function evaluate(source,timeoutMs=30000){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[bridge]);let buf='',timer=setTimeout(()=>{child.kill();reject(Error('timeout'));},timeoutMs);
  child.stderr.on('data',d=>process.stderr.write(d));
  child.stdout.on('data',c=>{buf+=c;let n;while((n=buf.indexOf('\n'))>=0){const o=JSON.parse(buf.slice(0,n));buf=buf.slice(n+1);
   if(o.type==='ready')child.stdin.write(JSON.stringify({id:'t',type:'runAll',cells:[{id:'c',source}]})+'\n');
   else if(o.id==='t'){clearTimeout(timer);child.kill();resolve(o.outputs[0]);}
  }});child.on('error',reject);
 });
}
(async()=>{
 const base='dim := 2;\ncoord := (x,y);\nT{^a ^b} := [[1,2],[4,8]];\n';
 const cases=[
  ['two-index symmetry',base+'S{^a ^b} := T{(^a ^b)};',/\[\[1, 3\], \[3, 8\]\]/],
  ['two-index antisymmetry',base+'A{^a ^b} := T{[^a ^b]};',/\[\[0, -1\], \[1, 0\]\]/],
  ['antisym repeated',base+'T{[^a ^b]} + T{(^a ^b)};',/\[\[1, 2\], \[4, 8\]\]/],
  ['mixed variance rejection','dim := 2; coord := (x,y); T{^a _b} := [[1,2],[4,8]]; T{(^a _b)};',/same upper\/lower position/],
  ['unclosed exclusion',base+'T{(^a | ^b)};',/Unclosed \|\.\.\.\|/],
  ['unmatched delimiter',base+'T{(^a ^b]};',/Unmatched/],
  ['one selected index',base+'T{(^a) ^b};',/at least two selected/],
  ['bad group on definition',base+'S{(^a ^b)} := T{^a ^b};',/left/],
  ['outside bars',base+'T{^a | ^b};',/only valid inside/]
 ];
 for(const [name,src,rx] of cases){const o=await evaluate(src);const str=o.error||o.results?.at(-1)?.value||'';assert.match(str,rx,name+': '+str);console.log('PASS',name,str.slice(0,120));}
 const arr3=JSON.stringify(Array.from({length:2},(_,a)=>Array.from({length:2},(_,b)=>Array.from({length:2},(_,c)=>a*4+b*2+c))));
 const sym3=await evaluate(`dim := 2; coord := (x,y); Q{^a ^b ^c} := ${arr3}; S{^a ^b ^c} := Q{(^a ^b ^c)};`);
 assert.ok(!sym3.error,'three-slot symmetry: '+sym3.error);console.log('PASS three-slot symmetry');
 const anti3=await evaluate(`dim := 2; coord := (x,y); Q{^a ^b ^c} := ${arr3}; A{^a ^b ^c} := Q{[^a ^b ^c]};`);
 assert.ok(!anti3.error,'three-slot antisymmetry: '+anti3.error);assert.match(anti3.results.at(-1).value,/\[\[\[0, 0\], \[0, 0\]\], \[\[0, 0\], \[0, 0\]\]\]/);console.log('PASS three-slot antisymmetry vanishes in dim 2');
 const arr4=JSON.stringify(Array.from({length:2},(_,a)=>Array.from({length:2},(_,b)=>Array.from({length:2},(_,c)=>Array.from({length:2},(_,d)=>a*8+b*4+c*2+d)))));
 for(const [name,notation] of [['separated symmetry','(^a | ^b _c | ^d)'],['separated antisymmetry','[^a | ^b _c | ^d]']]){
   // b is upper and c lower, with a,d swapped
   const src=`dim := 2; coord := (x,y); Q{^a ^b _c ^d} := ${arr4}; S{^a ^b _c ^d} := Q{${notation}};`;
   const o=await evaluate(src,60000);
   assert.ok(!o.error,name+': '+o.error);
   assert.match(o.results.at(-1).value,/S\{/);
   console.log('PASS',name,o.results.at(-1).value.slice(0,135));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
