const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const d=path.join(__dirname,'TensorWorksheetMac/Resources/Engine');
vm.runInThisContext(fs.readFileSync(path.join(d,'symengine.js'),'utf8'),{filename:'symengine.js'});
for(const file of ['rational','kernel','tensors','curvature','tensor-extensions','algebra','metrics','algebra-032a','session'])require(path.join(d,file+'.js'));
(async()=>{
const m=await SymEngineModule({wasmBinary:fs.readFileSync(path.join(d,'symengine.wasm'))});
const k=new TensorKernel(m);const run=expr=>k.run(expr+';').at(-1).value;
const eq=(expr,ref)=>{const output=run(expr),expected=run(ref);assert.equal(k.norm('('+output+')-('+expected+')'),'0',expr+' = '+output);return output};
console.log('selective',eq('expand((x+1)*(y+1),x)','(x+1)*(y+1)'));
console.log('factor selective',eq('factor(a*x+b*x,x)','(a+b)*x'));
console.log('function',run('difalias(t,A);difalias(t,B)'));
console.log('combine',run('combine(diff(A(t),t)*B(t)+A(t)*diff(B(t),t),productrule)'));
console.log('coeff',eq('coeff(A(t)*x^2+B(t)*x,x,2)','A(t)'));
console.log('normal',eq('normal((x^2-1)/(x-1))','x+1'));
console.log('pass v0.32c algebra smoke');
})().catch(e=>{console.error(e);process.exitCode=1});
