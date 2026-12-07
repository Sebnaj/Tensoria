'use strict';
// Mathematical acceptance tests for Tensoria 0.51b (real SymEngine WebAssembly).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..','dist'),manifest=require(root+'/engine-manifest-050.json');
vm.runInThisContext(fs.readFileSync(root+'/vendor/symengine.js','utf8'));
for(const file of manifest.bridgeOrder)require(path.join(root,file+'.js'));
(async()=>{
 const module=await SymEngineModule({wasmBinary:fs.readFileSync(root+'/vendor/symengine.wasm')});
 const k=new TensorKernel(module);let checks=0;
 const run=e=>k.run(e+';').at(-1),equal=(a,b,label)=>{const r=k.rational('('+a+')-('+b+')');assert.equal(r,'0',label+': '+a+' != '+b);checks++;};
 const restrict=r=>{assert(r.conditions.some(c=>c.text.includes(' != 0')),JSON.stringify(r));checks++;};
 let r=run('simplify((x^2-1)/(x-1))');equal(r.value,'x+1','baseline domain');restrict(r);
 assert.throws(()=>run('subs(x=1,simplify((x^2-1)/(x-1)))'),/nonzero condition/i);checks++;
 for(let a=1;a<=4;a++)for(let b=1;b<=4;b++){
  const factor=`(x+${a}*y)`,numer=`${factor}*(x+${b}*z)`,denom=`${factor}*(x+${a+1}*z)`;
  r=run('cancel(('+numer+')/('+denom+'))');equal(r.value,`(x+${b}*z)/(x+${a+1}*z)`,'rational common factor '+a+','+b);restrict(r);
  r=run(`factor(x^2+${a+b}*x*y+${a*b}*y^2)`);equal(r.value,`(x+${a}*y)*(x+${b}*y)`,'factor '+a+','+b);
 }
 for(let a=1;a<=5;a++)for(let b=1;b<=5;b++){
  const y=a, z=b;
  // Both polynomial arguments have a common factor (x+y), but neither divides the other.
  r=run(`cancel((x^2+(${y}*y+${z}*z)*x+${y*z}*y*z)/(x^2+(${y}*y+${z+1}*z)*x+${y*(z+1)}*y*z))`);
  equal(r.value,`(x+${z}*z)/(x+${z+1}*z)`,'multivariate polynomial GCD '+a+','+b);restrict(r);
 }
 for(let a=1;a<=4;a++)for(let b=a+1;b<=7;b++){
  r=run(`apart(x/((x-${a})*(x-${b})),x)`);
  equal(r.value,`x/((x-${a})*(x-${b}))`,'partial fractions '+a+','+b);restrict(r);
 }

 for(let a=1;a<=5;a++)for(let b=1;b<=5;b++){
  r=run(`cancel(((x+${a}*y)*(z+${b}*y))/((x+${a}*y)*(z+${b+1}*y)))`);
  equal(r.value,`(z+${b}*y)/(z+${b+1}*y)`,'common symbolic divisor '+a+','+b);
  restrict(r);
 }
 r=run('rewrite(x^4+2*x^2+3,x^2=y)');equal(r.value,'y^2+2*y+3','rewrite higher powers');
 r=run('subs_equiv(x^2=y,x^6+2*x^2+1)');equal(r.value,'y^3+2*y+1','subs_equiv higher powers');
 r=run('rewrite(x^3,y^2=z)');equal(r.value,'x^3','unmatched rewrite leaves expression unchanged');
 run('assume(u,real)');run('assume(u,nonzero)');
 r=run('simplify(sqrt(u^2)+abs(u))');equal(r.value,'2*abs(u)','real square root');
 assert.match(run('assumptions()').value,/real/);checks++;
 r=run('cse((x+y)^2+(x+y)^3)');assert.match(r.value,/CSE1/);checks++;
 assert.match(run('assumptions()').value,/nonzero/);checks++;
 run('assume(u,positive)');r=run('simplify(sqrt(u^2)+abs(u))');equal(r.value,'2*u','signed square root');
 assert.throws(()=>run('assume(u,negative)'),/Conflicting/);checks++;
 run('clearassumptions()');
 const WorksheetSession=globalThis.WorksheetSession;
 const originalSession=new WorksheetSession(k),saved=originalSession.export();
 assert(saved.data.kernel.symbolFacts.$type==='Map');checks++;
 // A frozen 0.51 snapshot lacks symbolFacts; 0.51b must import it safely.
 delete saved.data.kernel.symbolFacts;
 let hash=2166136261;for(const char of JSON.stringify(saved.data)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
 saved.checksum=(hash>>>0).toString(16);
 const recovered=new WorksheetSession(new TensorKernel(module));recovered.import(saved);assert(recovered.kernel.symbolFacts instanceof Map);checks++;
 assert.throws(()=>run('apart(1/(x^2+1),x)'),/distinct rational roots|requires distinct rational roots/i);checks++;
 assert.throws(()=>run('apart(1/(x-1)^2,x)'),/repeated poles/i);checks++;
 assert.throws(()=>run('apart(1/(x^2+y),x)'),/rational coefficients/i);checks++;
 const bench=new TensorKernel(module);bench.run('loadmetric(sphere2);');assert.equal(bench.run('RicciScalar();').at(-1).value,'2');checks++;
 console.log(`PASS 0.51b algebra: ${checks} independently checked assertions, domains, GCD, factoring, apart, rewrite, assumptions, sphere.`);
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
