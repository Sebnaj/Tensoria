const fs=require('fs'),vm=require('vm'),assert=require('assert');vm.runInThisContext(fs.readFileSync('dist/vendor/symengine.js','utf8'));require('./dist/rational.js');require('./dist/kernel.js');require('./dist/tensors.js');require('./dist/curvature.js');require('./dist/algebra.js');require('./dist/metrics.js');
(async()=>{const m=await SymEngineModule({wasmBinary:fs.readFileSync('dist/vendor/symengine.wasm')});let k=new TensorKernel(m),count=0;
const run=s=>k.run(s).at(-1);const result=s=>run(s).value;
function eq(s,v){assert.equal(result(s),v,s);count++;}
function zero(s){eq('simplify('+s+')','0');}
function fails(s,pattern){assert.throws(()=>result(s),pattern,s);count++;}
function fresh(){k=new TensorKernel(m);}
eq('eq := 2*x+3=7; lhs(eq)','3 + 2*x');eq('rhs(eq)','7');eq('isolate(eq,x)','x = 2');eq('sol := isolate(eq,x); simplify(subs(sol,eq))','7 = 7');
eq('simplify(lhs(subs(sol,eq))-rhs(subs(sol,eq)))','0');
eq('diff(eq,x)','2 = 0');eq('expand((x+1)^2=x^2+2*x+1)','1 + 2*x + x^2 = 1 + 2*x + x^2');
fails('lhs(x)',/expects an equation/);fails('rhs([1,2])',/expects an equation/);fails('(x=1)+2',/scalar/);fails('x=y=2',/scalar/);fails('sin(x=1)',/scalar/);
eq('subs([x=y,y=2],x)','2');eq('subs_simultaneous([x=y,y=2],x)','y');eq('subs_simultaneous([x=y,y=x],x-y)','-x + y');eq('rules := [x=y,y=2]; subs(rules,x)','2');
eq('subs_simultaneous(rules,x+y)','2 + y');eq('subs([x=2,y=3],x=y)','2 = 3');eq('subs(x=2,[x,x^2,x=3])','[2, 4, 2 = 3]');
fails('subs_simultaneous([x=2,x=3],x)',/repeat/);fails('subs([x=2,3],x)',/Each rule/);fails('subs([],x)',/at least/);fails('subs(x+y=2,x)',/Each rule/);
fails('isolate(x^2=4,x)',/linear/);fails('isolate(sin(x)=1,x)',/linear/);fails('isolate(F(x)+x=1,x)',/function argument/);fails('isolate(1/x=2,x)',/denominators/);fails('isolate(x=x,x)',/no unique/);fails('isolate(0*x=1,x)',/no unique/);fails('isolate(x+2,x)',/equation/);fails('isolate(x=2,x+1)',/symbol/);
fresh();let r=run('sol := isolate(c*x=b,x)');assert(r.conditions.some(c=>c.text==='c != 0'));count++;eq('lhs(sol)','x');assert(run('rhs(sol)').conditions.some(c=>c.text==='c != 0'));count++;
assert(run('v := rhs(sol); v+1').conditions.some(c=>c.text==='c != 0'));count++;assert(run('sol; %').conditions.some(c=>c.text==='c != 0'));count++;
fails('subs(c=0,sol)',/nonzero condition/);fails('subs(c=0,v)',/nonzero condition/);r=run('subs(c=2,sol)');assert.equal(r.conditions.length,0);count++;eq('subs([c=2,b=6],sol)','x = 3');
r=run('renamed := subs(c=d,sol)');assert(r.conditions.some(c=>c.text==='d != 0'));count++;fails('subs(d=0,renamed)',/nonzero condition/);
// Complete field-equation workflow and a different, equivalent acceleration equation.
fresh();result('difalias(t,[a,rho,p]);');
result('eq := 2*diff(a,t,t)/a\n + (diff(a,t)/a)^2 = -kappa*p;');
result('sol := isolate(eq,diff(a,t,t));');
zero('rhs(sol)+kappa*p*a/2+diff(a,t)^2/(2*a)');
result('other := a*diff(a,t,t)+diff(a,t)^2/2 = -kappa*p*a^2/2;');result('reduced := simplify(subs(sol,other));');zero('lhs(reduced)-rhs(reduced)');
result('friedmann := 3*(diff(a,t)/a)^2 = kappa*rho;');result('pressure := isolate(eq,p);');zero('rhs(pressure)+(2*diff(a,t,t)/a+(diff(a,t)/a)^2)/kappa');
// Independence of derivative symbols and changes in function arguments.
eq('subs(t=x, diff(a,t)=p)','diff(a(x),x) = p(x)');
zero('subs_simultaneous([t=x,x=t],a(t)+a(x))-a(x)-a(t)');
eq('subs_simultaneous([a=u,t=x],a)','u');eq('subs([t=x,a=u],a)','a(x)');
fails('isolate(diff(a,t)^2=1,diff(a,t))',/linear/);
result('w := isolate(2*diff(a,t,t)+3*diff(a,t)=0,diff(a,t,t));');zero('rhs(w)+3*diff(a,t)/2');
// Isolating a numeric coefficient adds no nonzero condition.
fresh();assert.equal(run('isolate(2*x=4,x)').conditions.length,0);count++;
eq('isolate(2*x+1=x+4,x)','x = 3');fails('subs(x=0,1/x)',/Undefined|nonfinite/);
console.log('Equation checks passed:',count);
})();
