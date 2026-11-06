const fs=require('fs'),vm=require('vm'),assert=require('assert');
vm.runInThisContext(fs.readFileSync('dist/vendor/symengine.js','utf8'));require('./dist/rational.js');require('./dist/kernel.js');require('./dist/tensors.js');require('./dist/curvature.js');require('./dist/algebra.js');require('./dist/metrics.js');
(async()=>{const m=await SymEngineModule({wasmBinary:fs.readFileSync('dist/vendor/symengine.wasm')});const k=new TensorKernel(m);let count=0;
function result(s){return k.run(s).at(-1).value;}
function equal(s,e){let got=result(s);assert.equal(got,e,s);count++;console.log('PASS',s,got);}
equal('1/3 + 1/6','1/2');equal('p := (x+1)^3; diff(p,x)','3 + 6*x + 3*x^2');equal('factor(x^2-1)','(1 + x)*(-1 + x)');equal('simplify((x^2-1)/(x-1))','1 + x');equal('subs(x=2,p)','27');
equal('diff(Phi(t,z),t,z)','diff(Phi(t,z),t,z)');equal('diff(diff(Phi(t,z),t),t)','diff(Phi(t,z),t,t)');equal('subs(diff(Phi(t,z),t)=u, diff(Phi(t,z),t)^2)','u^2');
console.log('product',result('diff(Phi(t,z)^2,t)'));
equal('restart(); metric([r,theta],[1,r^2]); ricci(1,1)','0');equal('ricci(2,2)','0');equal('scalar()','0');
equal('restart(); metric([theta,phi],[1,sin(theta)^2]); ricci(1,1)','1');console.log('sphere scalar',result('scalar()'));assert.equal(k.call('substitute',k.curvature(),'theta','pi/2'),'2');count++;
equal('restart(); metric([t,x,y,z],[-1,a(t)^2,a(t)^2,a(t)^2]); ricci(1,1)','-3*diff(a(t),t,t)/a(t)');
console.log('FLRW',result('scalar()'));
equal('restart(); metric([t,r,theta,phi],[-(1-2*M/r),1/(1-2*M/r),r^2,r^2*sin(theta)^2]); ricci(1,1)','0');equal('ricci(2,2)','0');equal('ricci(3,3)','0');console.log('Schwarzschild phi',result('ricci(4,4)'));equal('scalar()','0');
result('restart(); metric([t,r,theta,phi],[-f(r),1/f(r),r^2,r^2*sin(theta)^2]);');console.log('general Rtt',result('ricci(1,1)'));console.log('general Rrr',result('ricci(2,2)'));
for(let s of ['metric([x,y],[0,1])','diff(x,2)','metric([x,x],[1,1])','int(x,x)','metric([x,y],[[1,0],[0]])','x+process.exit()']){assert.throws(()=>result(s));count++;}

function zero(s){equal('simplify('+s+')','0');}
zero('ricci(1,1) - f(r)*(diff(f(r),r,r)/2+diff(f(r),r)/r)');
zero('ricci(2,2) + (diff(f(r),r,r)/2+diff(f(r),r)/r)/f(r)');
zero('ricci(3,3) - (1-f(r)-r*diff(f(r),r))');
zero('ricci(4,4) - sin(theta)^2*(1-f(r)-r*diff(f(r),r))');
result('restart(); metric([t,x,y,z],[-1,a(t)^2,a(t)^2,a(t)^2]);');
zero('einstein(1,1)-3*diff(a(t),t)^2/a(t)^2');
zero('scalar()-6*(diff(a(t),t,t)/a(t)+diff(a(t),t)^2/a(t)^2)');
equal('restart(); 1/3; % + 1/6','1/2');
assert.throws(()=>result('x := 2; diff(x^2,x)')); count++;
console.log('Checks:',count);fs.writeFileSync('test-results.txt','Passed '+count+' assertions, including exact rationals, algebra, jet derivatives, substitution, flat polar space, unit sphere, FLRW, Schwarzschild, and invalid input.\n');
})();
