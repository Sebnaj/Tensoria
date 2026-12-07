'use strict';
// Real SymEngine WASM regression for 0.51 algebra development overlay.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dist=path.join(__dirname,'../dist'),manifest=require(path.join(dist,'engine-manifest-050.json'));
vm.runInThisContext(fs.readFileSync(path.join(dist,'vendor/symengine.js'),'utf8'));
for(const file of manifest.bridgeOrder)require(path.join(dist,file+'.js'));
(async()=>{
 const wasm=fs.readFileSync(path.join(dist,'vendor/symengine.wasm'));
 const m=await SymEngineModule({wasmBinary:wasm});
 let k=new TensorKernel(m);
 const run=e=>k.run(e+';').at(-1), eq=(got,expect,label)=>assert.equal(k.rational('('+got+')-('+expect+')'),'0',label+' got '+got);
 const cond=r=>r.conditions.map(x=>x.text).join('|');
 let v=run('simplify((x^2-1)/(x-1))');eq(v.value,'x+1','simplify domain');assert.match(cond(v),/x.*1|1.*x/);
 assert.throws(()=>run('subs(x=1,simplify((x^2-1)/(x-1)))'),/nonzero condition/);
 for(const command of ['cancel','normal','simplify','fullsimplify']){
  const r=run(command+'((x+y)/(x^2-y^2))');eq(r.value,'1/(x-y)',command+' rational');assert.match(cond(r),/x\^2.*y\^2/);
 }
 v=run('cancel((x^2-y^2)/(x+y))');eq(v.value,'x-y','multivariable quotient');assert.match(cond(v),/x.*y/);
 v=run('cancel((x+1)/(x^2-1))');eq(v.value,'1/(x-1)','multivariable constant factor');assert.match(cond(v),/x\^2/);
 v=run('factor(x^2-y^2)');assert.match(v.value,/\*.*\(/);eq(v.value,'x^2-y^2','difference squares');
 v=run('factor(x^2+2*x*y+y^2)');assert.match(v.value,/\)\^2/);eq(v.value,'(x+y)^2','perfect square');
 v=run('together(1/x+1/y)');assert.ok(v.value.includes('/')&&!v.value.includes(' + '));eq(v.value,'(x+y)/(x*y)','together');assert.ok(v.conditions.length>=2);
 v=run('fullsimplify((x+y)/(x^2-y^2))');eq(v.value,'1/(x-y)','fullsimplify');
 v=run('horner(2*x^3+3*x^2+4*x+5,x)');eq(v.value,'2*x^3+3*x^2+4*x+5','horner');assert.ok(v.value.includes('*'));
 assert.match(run('algebracheck(sin(2*x),2*sin(x)*cos(x))').value,/Verified/);
 run('simplification(advanced)');assert.equal(run('simplify(sin(x)^2+cos(x)^2)').value,'1');
 run('assume(x,positive)');v=run('simplify(sqrt(x^2)+abs(x))');eq(v.value,'2*x','recursive assumptions');
 run('clearassumptions()');v=run('simplify(sqrt(x^2)+abs(x))');assert.notEqual(v.value,'2*x','no assumptions implies no signed sqrt rewrite');
 assert.throws(()=>run('simplification(none);simplify((x+y)^21)'),/refused/i);
 assert.throws(()=>run('simplify(1/(x-x))'),/zero|nonfinite|undefined/i);
 k=new TensorKernel(m);run('loadmetric(sphere2)');assert.equal(run('RicciScalar()').value,'2');
 k=new TensorKernel(m);run('loadmetric(minkowskicart)');assert.equal(run('fieldequations(Einstein,0)').value,'[]');
 k=new TensorKernel(m);run('loadmetric(kerr)');assert.ok(k.geometry&&k.geometry.matrix.length===4); // loading only; no long-running Kerr scalar computation
 console.log('PASS 0.51 algebra: domains, multivariate factors, assumption recursion, expansion guard, geometry smoke');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
