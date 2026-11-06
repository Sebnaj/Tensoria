'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const dist=path.join(__dirname,'dist');
vm.runInThisContext(fs.readFileSync(path.join(dist,'vendor/symengine.js'),'utf8'));
for(const name of ['rational','kernel','tensors','curvature','tensor-extensions','algebra','metrics','algebra-032a','algebra-033','geometry-audit-034','gr-operators-035','gr-dynamics-036','session'])require(path.join(dist,name+'.js'));
async function main(){
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(dist,'vendor/symengine.wasm'))});
 const k=new TensorKernel(m),s=new WorksheetSession(k);
 let n=0;
 function run(sources){s.reset();s.layout(sources.map((source,i)=>({id:i.toString(16).padStart(32,'0'),source})));return sources.map((_,i)=>s.execute(i).at(-1)?.value);}
 function eq(sources,expected){const results=run(sources);assert.equal(results.at(-1),expected,sources.join(' | '));console.log('PASS',sources.at(-1),results.at(-1));n++;}
 eq(['metric([t,x],[-1,1]);','liederivative([1,0],t^2+x);'],'2*t');
 eq(['metric([t,x],[-1,1]);','dalembertian(t^2+x^2);'],'0');
 eq(['metric([t,x],[-1,1]);','covariantlaplacian(t^2+x^2);'],'0');
 eq(['metric([t,x],[-1,1]);','checkkilling([1,0]);'],'Killing equation verified: Lie_X(g) = 0 (3 independent components).' );
 eq(['metric([t,x],[-1,1]);','riccisquared();'],'0');
 eq(['metric([t,x],[-1,1]);','geodesics();'],'[acc_t = 0, acc_x = 0]');
 eq(['assume(x,positive);','simplify(sqrt(x^2));'],'x');
 eq(['metric([t,x],[-1,1]);','savemetric(plano2);'],'Metric plano2 registered. Available with loadmetric(plano2) in new worksheets.');
 // Repeated registration is rejected before alteration.
 s.reset();s.layout([{id:('f'.repeat(32)),source:'metric([t,x],[-1,1]);'},{id:('e'.repeat(32)),source:'savemetric(plano2);'}]);s.execute(0);assert.throws(()=>s.execute(1),/already exists/i);n++;
 // A wrong syntax statement must stop before succeeding subsequent cells.
 const bad=['a:=1;','b:=a+2;','loadmetric(blablabla','c:=100;'];s.reset();s.layout(bad.map((source,i)=>({id:String(i+50).padStart(32,'0'),source})));let stopAt=-1;
 for(let i=0;i<bad.length;i++){try{s.execute(i);}catch(e){stopAt=i;break;}}
 assert.equal(stopAt,2);assert.equal(s.kernel.env.has('c'),false);n++;
 // Stable references retain their meaning when an earlier cell is inserted.
 const refs=[{id:('a'.repeat(32)),source:'1+2;'},{id:('b'.repeat(32)),source:'outputid(c_'+('a'.repeat(32))+');'}];s.reset();s.layout(refs);s.execute(0);assert.equal(s.execute(1).at(-1).value,'3');n++;
 console.log('Web v0.36 engine parity checks passed:',n);
}
main().catch(e=>{console.error(e);process.exitCode=1});
