const fs=require('fs'),vm=require('vm'),assert=require('assert');vm.runInThisContext(fs.readFileSync('dist/vendor/symengine.js','utf8'));require('./dist/rational.js');require('./dist/kernel.js');require('./dist/tensors.js');require('./dist/curvature.js');require('./dist/algebra.js');require('./dist/metrics.js');
(async()=>{const m=await SymEngineModule({wasmBinary:fs.readFileSync('dist/vendor/symengine.wasm')});let k=new TensorKernel(m),count=0;
function result(s){return k.run(s).at(-1).value;}
function eq(s,v){assert.equal(result(s),v,s);count++;}
function zero(s){eq('simplify('+s+')','0');}
function fails(s){assert.throws(()=>result(s),s);count++;}
eq('difalias(t,a); a','a(t)');eq('diff(a,z)','0');eq('diff(a,t,t)','diff(a(t),t,t)');
eq('difalias([t,z],[Phi,L]); diff(Phi,t,z)','diff(Phi(t,z),t,z)');
zero('diff(Phi*L,t)-diff(Phi,t)*L-Phi*diff(L,t)');
eq('subs(t=x,Phi)','Phi(x,z)');eq('diff(subs(t=x,Phi),x)','diff(Phi(x,z),x)');eq('diff(subs(t=x,Phi),t)','0');
eq('subs(t=2,Phi)','Phi(2,z)');eq('diff(subs(t=2,Phi),t)','0');
eq('subs(t=x^2, diff(a,t))','D(a,[1],[x^2])');
zero('diff(a(x^2),x)-2*x*D(a,[1],[x^2])');
zero('diff(a(x^2),x,x)-2*D(a,[1],[x^2])-4*x^2*D(a,[2],[x^2])');
zero('diff(subs(t=x^2,diff(a,t)),x)-2*x*D(a,[2],[x^2])');
zero('diff(Phi(x,x),x)-D(Phi,[1,0],[x,x])-D(Phi,[0,1],[x,x])');
zero('diff(Phi(a(t),z),t)-D(Phi,[1,0],[a(t),z])*diff(a,t)');
zero('diff(subs(t=x,a(t)+t),x)-diff(a(x),x)-1');
eq('subs(a=u,a^2)','u^2');eq('subs(diff(a,t)=u,diff(a,t)^2)','u^2');
eq('subs(t=x, subs(x=t, a(x)))','a(x)');
eq('subs(t=z,Phi)','Phi(z,z)');
zero('diff(subs(t=z,Phi),z)-D(Phi,[1,0],[z,z])-D(Phi,[0,1],[z,z])');
// Plain-text derivative export must survive parse / evaluation without changing its meaning.
for(const src of ['diff(a(x^2),x,x)','diff(Phi(x,x),x)','diff(Phi(a(t),z),t)','subs(t=2,diff(a,t,t))']){const original=result(src);zero('('+original+')-('+src+')');}
assert.equal(k.run('diff(Phi,t,z)').at(-1).latex,'\\Phi_{,tz}');count++;
k.compact=false;assert(k.run('diff(Phi,t,z)').at(-1).latex.includes('\\frac'));count++;
result('metric([t,x,y,z],[-1,a^2,a^2,a^2]);');zero('ricci(1,1)+3*diff(a,t,t)/a');zero('einstein(1,1)-3*diff(a,t)^2/a^2');
fails('difalias([x],a)');fails('a := t^2');fails('difalias(t,t)');fails('difalias(t,sin)');fails('difalias([],b)');fails('difalias([t,t],b)');fails('difalias(t,[b,b])');fails('difalias(a,b)');fails('difalias(t,TWSUB5)');fails('diff(a,a)');
eq('errorRate+1','1 + errorRate');eq('restart(); diff(a,t)','0');
fails('q := b^2; difalias(t,b)');eq('restart(); difalias(t,a); difalias(t,a); a','a(t)');
fails('difalias(z,t)');fails('difalias(Pi,b)');k.compact=false;result('restart()');assert.equal(k.compact,false);count++;
console.log('Dependency checks passed:',count);
})();
