'use strict';
// Independent numeric goldens for six built-in GR metrics. No SymEngine or Xcode.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const context={DefaultMetrics:[],validateMetricPreset:p=>p};
vm.runInNewContext(fs.readFileSync(path.join(root,'macos/TensorWorksheetMac/Resources/Engine/kernel.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(path.join(root,'development/macos-v0.41/metrics-builtin-041.js'),'utf8'),context);
const presets=new Map(context.DefaultMetrics.map(x=>[x.name,x]));
const required=['kerr','vaidya','ltb','szekeresszafron','szekeresI','szekeresII'];
for(const name of required)assert.ok(presets.has(name),'Missing verified metric preset '+name);
const trigonometry={sin:Math.sin,cos:Math.cos,tan:Math.tan,exp:Math.exp,log:Math.log,sqrt:Math.sqrt,abs:Math.abs};
function evaluate(ast,env,functions){
 if(ast.kind==='number')return Number(ast.value);
 if(ast.kind==='name'){
   if(ast.value==='pi'||ast.value==='Pi')return Math.PI;
   if(!(ast.value in env))throw Error('Unknown numeric variable '+ast.value);
   return env[ast.value];
 }
 if(ast.kind==='unary')return (ast.op==='-'?-1:1)*evaluate(ast.a,env,functions);
 if(ast.kind==='list')return ast.items.map(x=>evaluate(x,env,functions));
 if(ast.kind==='binary'){
  const a=evaluate(ast.a,env,functions),b=evaluate(ast.b,env,functions);
  if(ast.op==='+')return a+b;
  if(ast.op==='-')return a-b;
  if(ast.op==='*')return a*b;
  if(ast.op==='/')return a/b;
  if(ast.op==='^')return Math.pow(a,b);
  throw Error('Unsupported numerical operation '+ast.op);
 }
 if(ast.kind==='call'){
  if(ast.name==='diff'){
   if(ast.args.length!==2||ast.args[1].kind!=='name')throw Error('Only first derivatives are supported by the independent golden evaluator.');
   const variable=ast.args[1].value,center=env[variable];
   if(!Number.isFinite(center))throw Error('Derivative coordinate unavailable: '+variable);
   const h=1e-5*(1+Math.abs(center));
   return (evaluate(ast.args[0],{...env,[variable]:center+h},functions)-
           evaluate(ast.args[0],{...env,[variable]:center-h},functions))/(2*h);
  }
  const args=ast.args.map(x=>evaluate(x,env,functions));
  if(Object.prototype.hasOwnProperty.call(trigonometry,ast.name))return trigonometry[ast.name](...args);
  if(typeof functions[ast.name]==='function')return functions[ast.name](...args);
  throw Error('Unknown numeric function '+ast.name);
 }
 throw Error('Unknown parsed expression '+ast.kind);
}
function metric(name,env,functions={}){
 const preset=presets.get(name);assert.equal(preset.coordinates.length,4);
 const value=evaluate(context.parseTensor(preset.metric),env,functions);
 const m=Array.isArray(value[0])?value:value.map((v,i)=>Array.from({length:4},(_,j)=>i===j?v:0));
 assert.equal(m.length,4);
 assert.ok(m.every(row=>row.length===4));
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  assert.ok(Number.isFinite(m[i][j]),name+' component not finite at the selected regular sample');
  near(m[i][j],m[j][i],name+' metric symmetry');
 }
 return m;
}
function near(a,b,label,tol=2e-7){
 assert.ok(Number.isFinite(a)&&Number.isFinite(b),'Non-finite '+label);
 assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
}
const r=8.0,theta=1.1,M=1.7,a=0.6;
const envK={t:0,r,theta,phi:0,M,a};
const gK=metric('kerr',envK);
const sigma=r*r+a*a*Math.cos(theta)**2,delta=r*r-2*M*r+a*a,sin2=Math.sin(theta)**2;
near(gK[0][3],-2*M*a*r*sin2/sigma,'Kerr g_tphi');
near(gK[0][0]*gK[3][3]-gK[0][3]**2,-delta*sin2,'Kerr t-phi block determinant');
near((gK[0][0]*gK[3][3]-gK[0][3]**2)*gK[1][1]*gK[2][2],-sigma*sigma*sin2,'Kerr full determinant');
const g0=metric('kerr',{...envK,a:0}),f=1-2*M/r;
near(g0[0][0],-f,'Kerr Schwarzschild limit g_tt');
near(g0[1][1],1/f,'Kerr Schwarzschild limit g_rr');
near(g0[2][2],r*r,'Kerr Schwarzschild limit g_theta theta');
near(g0[3][3],r*r*sin2,'Kerr Schwarzschild limit g_phi phi');
near(g0[0][3],0,'Kerr Schwarzschild limit no rotation');

const v=1.25,rV=5.4,Ms=v=>1.3+0.07*v;
const gV=metric('vaidya',{v,r:rV,theta,phi:0},{M:Ms});
const fV=1-2*Ms(v)/rV;
near(gV[0][0],-fV,'Ingoing Vaidya g_vv');
near(gV[0][1],1,'Ingoing Vaidya g_vr');
near(gV[1][1],0,'Ingoing Vaidya g_rr');
const invRR=-gV[0][0]/(gV[0][1]**2);
near(invRR,fV,'Vaidya inverse g^rr');
near(rV*(1-invRR)/2,Ms(v),'Vaidya Misner-Sharp mass');
const hV=1e-5;
const gvPlus=metric('vaidya',{v:v+hV,r:rV,theta,phi:0},{M:Ms});
const gvMinus=metric('vaidya',{v:v-hV,r:rV,theta,phi:0},{M:Ms});
const dvGvv=(gvPlus[0][0]-gvMinus[0][0])/(2*hV);
near(dvGvv/rV,2*0.07/(rV*rV),'Vaidya null flux target, inferred from metric derivative (not computed Einstein tensor)');

const tL=0.8,rL=3.6, R=(t,r)=>r*(1+0.1*t)+0.04*r*r;
const k=r=>0.09*r/(1+r);
const gL=metric('ltb',{t:tL,r:rL,theta,phi:0},{R,k});
const Rr=1+0.1*tL+0.08*rL,Rt=0.1*rL,radial=R(tL,rL);
near(gL[1][1],Rr*Rr/(1-k(rL)),'LTB radial metric');
near(gL[2][2],radial*radial,'LTB areal radius metric');
const misnerSharpFromMetric=radial/2*(1+Rt*Rt-Rr*Rr/gL[1][1]);
near(misnerSharpFromMetric,radial/2*(Rt*Rt+k(rL)),'LTB geometric Misner-Sharp mass');

const x=.6,y=-.4,z=1.6,t=.7;
const PhiI=(t,z)=>(1+0.12*t)*(1.4+0.3*z);
const nu=(z,x,y)=>-Math.log((1+x*x+y*y)/2);
const gI=metric('szekeresI',{t,z,x,y,eps:1},{Phi:PhiI,nu,k});
const PhiIz=0.3*(1+0.12*t),F=PhiI(t,z);
near(gI[1][1],PhiIz**2/(1-k(z)),'Szekeres I spherical subfamily radial = LTB');
near(gI[2][2],4*F**2/(1+x*x+y*y)**2,'Szekeres I stereographic sphere coefficient');
near(gI[3][3],gI[2][2],'Szekeres I transverse symmetry');

const funcsII={Phi:t=>1+0.08*t,lambda:(t,z)=>0.3+0.02*t*z,
 U:z=>0.13+0.01*z,V1:z=>.04*z,V2:z=>-.03*z,W:z=>0.6};
const envII={t,z,x,y,k0:1};
const gII=metric('szekeresII',envII,funcsII);
const den=1+(x*x+y*y)/4;
const S=(funcsII.U(z)*(x*x+y*y)/2+funcsII.V1(z)*x+funcsII.V2(z)*y+2*funcsII.W(z));
near(gII[1][1],(funcsII.lambda(t,z)+funcsII.Phi(t)*S/den)**2,'Szekeres II longitudinal metric');
near(gII[2][2],(funcsII.Phi(t)/den)**2,'Szekeres II transverse metric');
const shifted=metric('szekeresII',{...envII,z:z+.35},funcsII);
near(shifted[2][2],gII[2][2],'Szekeres II beta_z = 0');
const gFlat=metric('szekeresII',{...envII,k0:0},{...funcsII,lambda:()=>0,U:()=>0,V1:()=>0,V2:()=>0,W:()=>0.5});
near(gFlat[1][1],funcsII.Phi(t)**2,'Szekeres II FLRW subfamily g_zz');
near(gFlat[2][2],funcsII.Phi(t)**2,'Szekeres II FLRW subfamily g_xx');

const alpha=(t,z,x,y)=>0.1*t+0.2*z+0.01*x*y;
const beta=(t,z,x,y)=>0.02*t+0.05*z-0.03*y;
const gS=metric('szekeresszafron',{t,z,x,y},{alpha,beta});
near(gS[1][1],Math.exp(2*alpha(t,z,x,y)),'General Szafron exp(alpha)');
near(gS[2][2],Math.exp(2*beta(t,z,x,y)),'General Szafron exp(beta)');
near(gS[2][2],gS[3][3],'General Szafron transverse symmetry');
const gSShift=metric('szekeresszafron',{t,z:z+.2,x,y},{alpha,beta});
assert.ok(Math.abs(gSShift[2][2]-gS[2][2])>0.001,'General Szafron must allow nonzero beta_z.');
console.log('PASS 0.44: Kerr determinant/limit; Vaidya inverse and mass; LTB mass; Szekeres I sphere; Szekeres II beta_z/FLRW; general Szafron.');
console.log('NOTE: These are independent metric-level goldens, not a full symbolic curvature/EFE proof for arbitrary free functions.');
