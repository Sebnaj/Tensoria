const fs=require('fs'),vm=require('vm'),assert=require('assert');vm.runInThisContext(fs.readFileSync('dist/vendor/symengine.js','utf8'));require('./dist/rational.js');require('./dist/kernel.js');require('./dist/tensors.js');require('./dist/curvature.js');require('./dist/algebra.js');require('./dist/metrics.js');require('./dist/session.js');
(async()=>{const m=await SymEngineModule({wasmBinary:fs.readFileSync('dist/vendor/symengine.wasm')});let k=new TensorKernel(m),s=new WorksheetSession(k),n=0;
const eq=(a,b)=>{assert.deepStrictEqual(a,b);n++},bad=f=>{assert.throws(f);n++},run=code=>k.run(code).at(-1).value;
run('dim:=2;coord:=(t,r);metric([-1,r^2]);T{^a _b}:=[[1,2],[3,4]];u{^a}:=[t,r];');
for(const [src,v] of [['T{^1 _2}','2'],['T{^t _r}','2'],['T{^r _t}','3'],['T{^t _t}','1'],['T{^1 _1}','1'],['u{^t}*u{^t}','t^2'],['components(T{^a _r})','[2, 4]'],['components(T{^t _b})','[1, 2]'],['u{_r}','r^3'],['u{^t ;r}','0'],['u{^r ;r}','2'],['u{^2 ;2}','2']])eq(run(src),v);
for(const src of ['T{^0 _1}','T{^3 _1}','u{^t}:=[1,2]','u{^1 ;3}'])bad(()=>run(src));
s.reset();let cells=[{id:'a',source:'x:=2;10;20;'}, {id:'b',source:'output(1)+output(1,2);'}, {id:'c',source:'x:=5;'}];s.layout(cells);eq(s.execute(0).at(-1).value,'20');eq(s.execute(1).at(-1).value,'30');s.execute(2);bad(()=>s.output(1));s.execute(0);eq(s.output(1),'20');eq(s.output(1,1),'2');
cells[1].source='x:=9;badfunction(';s.layout(cells);bad(()=>s.execute(1));eq(k.env.get('x'),'2');bad(()=>s.output(2));
cells[0].source='99;';s.layout(cells);bad(()=>s.output(1));bad(()=>s.execute(0));s.reset();eq(s.execute(0)[0].value,'99');eq(s.output(1),'99');bad(()=>s.output(0));bad(()=>s.output(1,9));
s.reset();bad(()=>s.output(1));
cells=[{id:'frame',source:'dim:=2;coord:=(r,theta);metric([1,r^2]);'}, {id:'tensor',source:'u{^a}:=[r,0];u{_a};'}, {id:'recall',source:'components(output(2));'}];s.layout(cells);
const metric=s.execute(0);eq(metric.filter(r=>r.conditions.length).length,1);const tens=s.execute(1);eq(tens.at(-1).conditions.length,0);eq(s.records.get('tensor').values.at(-1).conditions.length>0,true);eq(s.execute(2).at(-1).value,'[r, 0]');
// Conditions remain active through recalled values even when hidden from routine display.
eq(k.history.at(-1).conditions.length>0,true);
cells.push({id:'restart',source:'restart;'});s.layout(cells);s.execute(3);bad(()=>s.output(2));eq(k.dimension,null);
// A distant cell can recall cell 3 without evaluating the intervening cells.
s.reset();cells=Array.from({length:237},(_,i)=>({id:'c'+i,source:i===2?'7;':i===236?'output(3)^2;':''}));s.layout(cells);s.execute(2);eq(s.execute(236).at(-1).value,'49');
// Saved function derivatives and equations retain their structured values.
s.reset();cells=[{id:'f',source:'difalias(t,a);diff(a,t);'}, {id:'d',source:'diff(output(1),t);'}, {id:'e',source:'x+1=3;'}, {id:'rhs',source:'rhs(output(3));'}];s.layout(cells);s.execute(0);eq(s.execute(1).at(-1).value,'diff(a(t),t,t)');s.execute(2);eq(s.execute(3).at(-1).value,'3');
console.log('Session and component checks passed:',n);
})().catch(e=>{console.error(e);process.exitCode=1;});
