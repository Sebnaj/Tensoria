'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'TensorWorksheetMac','Resources','Engine');
vm.runInThisContext(fs.readFileSync(path.join(dir,'symengine.js'),'utf8'),{filename:'symengine.js'});
for(const f of ['rational','kernel','tensors','curvature','tensor-extensions','algebra','metrics','algebra-032a','algebra-033','session'])require(path.join(dir,f+'.js'));
(async()=>{
 const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(dir,'symengine.wasm'))});
 const k=new TensorKernel(m),run=s=>k.run(s+';').at(-1);
 assert.match(run('assume(x,positive)').value,/positive/);
 assert.equal(run('simplify(abs(x))').value,'x');
 assert.equal(run('simplify(sqrt(x^2))').value,'x');
 assert.throws(()=>run('assume(x,negative)'),/Conflicting/);
 assert.equal(k.symbolAssumptions.get('x'),'positive');
 assert.throws(()=>run('x := -2'),/Cannot assign/);
 assert.match(run('assumptions()').value,/positive/);
 run('clearassumptions()');assert.equal(k.symbolAssumptions.size,0);
 assert.match(run('assume(y,negative)').value,/negative/);
 assert.equal(k.norm('('+run('simplify(abs(y))').value+')+y'),'0');
 assert.equal(k.norm('('+run('simplify(sqrt(y^2))').value+')+y'),'0');
 assert.throws(()=>run('assume(x,unknown)'),/Use assume/);
 assert.throws(()=>run('assume(pi,positive)'),/reserved/);
 assert.throws(()=>run('part(x+2,[3])'),/path does not exist/);
 assert.equal(run('part(x+2,[1])').value,'2'); // SymEngine canonicalizes as 2+x
 assert.equal(k.norm('('+run('replacepart(x+2,[1],y)').value+')-(y+x)'),'0');
 const s=new WorksheetSession(new TensorKernel(m));
 const make=id=>({id,kind:'calculation',source:'assume(x,positive);'});
 const id='c11111111-1111-1111-1111-111111111111';s.layout([make(id)]);s.execute(0);
 const saved=s.export(),t=new WorksheetSession(new TensorKernel(m));t.import(saved);
 assert.equal(t.kernel.symbolAssumptions.get('x'),'positive');
 assert.equal(t.kernel.run('simplify(abs(x));').at(-1).value,'x');
 // Previous snapshots migrate without assumptions or recalculation.
 const old=s.export();delete old.data.kernel.symbolAssumptions;
 const hash=text=>{let n=2166136261;for(let i=0;i<text.length;i++){n^=text.charCodeAt(i);n=Math.imul(n,16777619);}return (n>>>0).toString(16)};
 old.checksum=hash(JSON.stringify(old.data));
 const legacy=new WorksheetSession(new TensorKernel(m));legacy.import(old);
 assert.equal(legacy.kernel.symbolAssumptions.size,0);
 console.log('v0.33 conservative assumption, expression-part and snapshot tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
