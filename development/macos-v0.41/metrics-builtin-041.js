/* Tensoria 0.41: metric library extension, loaded immediately after metrics.js.
 * Signature (-,+,+,+); coordinates/implicit functions explicitly retained.
 * These are metric ansaetze: field evolution/constraints are NOT imposed by loadmetric.
 */
(function(root){
'use strict';
if(!Array.isArray(root.DefaultMetrics)||typeof root.validateMetricPreset!=='function')
 throw Error('Metrics v0.41 requires the existing verified metric library.');

// Kinematic class-I form. The quadratic E = exp(-nu) is an additional
// Szekeres-Szafron *constraint*, not expanded into the metric matrix;
// expanding arbitrary P,Q,S derivatives here exhausts the WASM algebra heap.
const szekI_A='(diff(Phi(t,z),z)+Phi(t,z)*diff(nu(z,x,y),z))';
const szekI_B='(Phi(t,z)*exp(nu(z,x,y)))^2';

const szekII_C='(1+k0*(x^2+y^2)/4)';
const szekII_B='(U(z)*(x^2+y^2)/2+V1(z)*x+V2(z)*y+2*W(z))';
const szekII_A='(lambda(t,z)+Phi(t)*('+szekII_B+')/('+szekII_C+'))^2';
const szekII_T='(Phi(t)/('+szekII_C+'))^2';

const kSigma='(r^2+a^2*cos(theta)^2)';
const kDelta='(r^2-2*M*r+a^2)';
const kTT='-(1-2*M*r/'+kSigma+')';
const kTP='-2*M*a*r*sin(theta)^2/'+kSigma;
const kPP='sin(theta)^2*(r^2+a^2+2*M*a^2*r*sin(theta)^2/'+kSigma+')';

const presets=[
 {name:'szekeresszafron',label:'Szekeres–Szafron · general exponential form',
 coordinates:['t','z','x','y'],
 metric:'[-1,exp(2*alpha(t,z,x,y)),exp(2*beta(t,z,x,y)),exp(2*beta(t,z,x,y))]',
 dependencies:[{name:'alpha',args:['t','z','x','y']},{name:'beta',args:['t','z','x','y']}],
 notes:'General synchronous comoving exponential ansatz, BEFORE splitting on beta_z. Arbitrary alpha/beta, not an automatically solved field system.'},
 {name:'szekeresI',label:'Szekeres–Szafron · class I (beta_z ≠ 0)',
 coordinates:['t','z','x','y'],
 metric:'[-1,('+szekI_A+')^2/(eps-k(z)),'+szekI_B+','+szekI_B+']',
 dependencies:[{name:'Phi',args:['t','z']},{name:'nu',args:['z','x','y']},{name:'k',args:['z']}],
 notes:'Memory-safe kinematic class I: e^alpha=(Phi_z+Phi nu_z)/sqrt(eps-k), e^beta=Phi exp(nu). For exact Szekeres-Szafron class I, exp(-nu) must equal [(x-P(z))²+(y-Q(z))²+eps*S(z)²]/(2*S(z)). This quadratic constraint and field evolution are not imposed automatically; eps=1,0,-1.'},
 {name:'szekeresII',label:'Szekeres–Szafron · class II (beta_z = 0)',
 coordinates:['t','z','x','y'],
 metric:'[-1,'+szekII_A+','+szekII_T+','+szekII_T+']',
 dependencies:[{name:'Phi',args:['t']},{name:'lambda',args:['t','z']},{name:'U',args:['z']},{name:'V1',args:['z']},{name:'V2',args:['z']},{name:'W',args:['z']}],
 notes:'e^alpha=lambda(t,z)+Phi(t) S(z,x,y)/Cden(x,y), e^beta=Phi(t)/Cden; S=U(z)*(x²+y²)/2+V1(z)*x+V2(z)*y+2W(z); Cden=1+k0*(x²+y²)/4; k0=0,+1,-1. Field evolution not imposed.'},
 {name:'ltb',label:'Lemaître–Tolman–Bondi · comoving',
 coordinates:['t','r','theta','phi'],
 metric:'[-1,diff(R(t,r),r)^2/(1-k(r)),R(t,r)^2,R(t,r)^2*sin(theta)^2]',
 dependencies:[{name:'R',args:['t','r']},{name:'k',args:['r']}],
 notes:'LTB with g_rr=R_r²/(1-k(r)) and k(r)=-2E(r) in the alternative energy convention. Evolution equations are not imposed.'},
 {name:'kerr',label:'Kerr · Boyer–Lindquist (M,a)',
 coordinates:['t','r','theta','phi'],
 metric:'[['+kTT+',0,0,'+kTP+'],[0,'+kSigma+'/'+kDelta+',0,0],[0,0,'+kSigma+',0],['+kTP+',0,0,'+kPP+']]',
 dependencies:[],
 notes:'Kerr signature (-,+,+,+); Sigma=r²+a²*cos(theta)², Delta=r²-2Mr+a²; a=J/M, g_tphi=-2M a r sin(theta)²/Sigma. Boyer–Lindquist coordinate singularities remain.'},
 {name:'vaidya',label:'Vaidya · ingoing advanced v',
 coordinates:['v','r','theta','phi'],
 metric:'[[-(1-2*M(v)/r),1,0,0],[1,0,0,0],[0,0,r^2,0],[0,0,0,r^2*sin(theta)^2]]',
 dependencies:[{name:'M',args:['v']}],
 notes:'Ingoing Vaidya with advanced null coordinate v, g_vr=+1 and M(v); outgoing retarded metric has opposite sign in the cross term.'}
];
const previous=new Set(root.DefaultMetrics.map(x=>x.name.toLowerCase()));
for(const preset of presets){
 if(previous.has(preset.name.toLowerCase()))throw Error('Duplicate built-in metric '+preset.name);
 root.validateMetricPreset(preset);
 root.DefaultMetrics.push(preset);
 previous.add(preset.name.toLowerCase());
}
root.TensoriaMetrics041=Object.freeze(presets.map(p=>p.name));
})(globalThis);
