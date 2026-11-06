// v0.32d: symbolic affine solve, quadratic fallback, domain conditions.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, 'TensorWorksheetMac/Resources/Engine');
vm.runInThisContext(fs.readFileSync(path.join(root, 'symengine.js'), 'utf8'), {filename:'symengine.js'});
for (const f of ['rational','kernel','tensors','curvature','tensor-extensions','algebra','metrics','algebra-032a','session']) require(path.join(root, f+'.js'));
(async () => {
  const m = await SymEngineModule({wasmBinary:fs.readFileSync(path.join(root,'symengine.wasm'))});
  const k = new TensorKernel(m);
  const run = s => k.run(s+';').at(-1);
  const a = run('solve(A*x+B=0,x)');
  assert.equal(k.norm('('+a.value.slice(1,-1)+')+B/A'),'0');
  assert.ok(a.conditions.some(c=>c.text.includes('A != 0')),'Linear solve must expose nonzero coefficient');
  const b = run('solve(x^2-5*x+6=0,x)');
  assert.ok(b.value.includes('2') && b.value.includes('3'));
  const c = run('isolate(2*x+3=0,x)');
  assert.ok(c.value.includes('x ='));
  const d = run('cancel((x^2-1)/(x-1))');
  assert.equal(k.norm('('+d.value+')-(x+1)'),'0');
  const e = run('collect(a*x^2+b*x+c*x^2,x)');
  assert.equal(k.norm('('+e.value+')-((a+c)*x^2+b*x)'),'0');
  assert.throws(()=>run('subs(x=0,1/x)'), /nonfinite|zero|denominator|domain/i);
  console.log('v0.32d algebra and domain tests passed');
})().catch(err=>{console.error(err);process.exitCode=1});
