/* Tensoria v0.46 RC2: editable metric templates, Kerr definition substitution.
 * Only metric expressions are rewritten. No curvature answers are hardcoded.
 */
(function(root){
'use strict';
const presets=root.DefaultMetrics;
if(!Array.isArray(presets))throw Error('v0.46 RC2 requires the existing metric library.');
const byName=n=>{const p=presets.find(x=>x.name===n);if(!p)throw Error('Missing builtin metric '+n);return p;};
// Keep the displayed name and the actual dependency aligned: a=a(t), not a constant.
const flrw=byName('flrwflat');
flrw.label='FLRW flat';
flrw.metric='[-1,a(t)^2,a(t)^2,a(t)^2]';
flrw.dependencies=[{name:'a',args:['t']}];

// Kerr in Boyer-Lindquist coordinates, (-+++). The stored preset is symbolic;
// the explicit equations below are substituted BEFORE defineMetric computes g^-1.
const kerr=byName('kerr');
const S='Sigma(r,theta)',D='Delta(r)',s='sin(theta)^2';
const tt='-('+D+'-a^2*'+s+')/'+S;
const tp='-2*M*a*r*'+s+'/'+S;
const pp='sin(theta)^2*((r^2+a^2)^2-a^2*'+D+'*sin(theta)^2)/'+S;
kerr.label='Kerr · Boyer-Lindquist (Sigma, Delta)';
kerr.metric='[['+tt+',0,0,'+tp+'],[0,'+S+'/'+D+',0,0],[0,0,'+S+',0],['+tp+',0,0,'+pp+']]';
kerr.dependencies=[{name:'Sigma',args:['r','theta']},{name:'Delta',args:['r']}];
kerr.notes='Sigma(r,theta)=r^2+a^2*cos(theta)^2; Delta(r)=r^2-2*M*r+a^2. These editable equations are expanded before curvature calculations. Signature (-,+,+,+).';
// Source of truth for *defaults*; an edited worksheet equation overrides these.
const defaultKerr={
 eqSigma:'Sigma(r,theta) = r^2+a^2*cos(theta)^2',
 eqDelta:'Delta(r) = r^2-2*M*r+a^2'
};

// Most general known IRROTATIONAL shear-free comoving ansatz with isotropic
// Cartesian spatial coordinates. No Einstein equations are imposed here.
const shearfree={
 name:'shearfreesussman',
 label:'Shear-free · Sussman (general)',
 coordinates:['t','x','y','z'],
 metric:'[-N(t,x,y,z)^2/L(t,x,y,z)^2,1/L(t,x,y,z)^2,1/L(t,x,y,z)^2,1/L(t,x,y,z)^2]',
 dependencies:[{name:'N',args:['t','x','y','z']},{name:'L',args:['t','x','y','z']}],
 notes:'Irrotational shear-free comoving ansatz ds^2=(-N^2 dt^2+dx^2+dy^2+dz^2)/L^2. N,L arbitrary at the metric level. Field equations and matter constraints are not imposed. Sussman et al., EPJC 86, 793 (2026), eq. (1).'
};
if(presets.some(x=>x.name===shearfree.name))throw Error('Duplicate built-in metric '+shearfree.name);
root.validateMetricPreset(shearfree);
presets.push(shearfree);

const Parent=root.TensorKernel,parse=root.parseTensor;
class EditableMetrics046RC2 extends Parent{
 // Preserve the old loadmetric(kerr) API, but give the underlying engine true
 // definitions (not two unrelated formal functions with coincidental labels).
 ensureKerrEquations(){
  const coords=['t','r','theta','phi'];
  if(this.coordinates&&JSON.stringify(this.coordinates)!==JSON.stringify(coords))
   throw Error('Kerr requires coordinates [t,r,theta,phi]. Restart or open a fresh worksheet.');
  this.setDimension(4);this.setCoordinates(coords);
  for(const d of kerr.dependencies){
   const current=this.dependencies.get(d.name);
   if(current&&JSON.stringify(current)!==JSON.stringify(d.args))throw Error('Incompatible declared dependencies of '+d.name);
   if(!current)super.eval(parse('difalias(['+d.args.join(',')+'],'+d.name+')'));
  }
  for(const [key,expression] of Object.entries(defaultKerr)){
   if(this.env.has(key))continue;
   const equation=this.eval(parse(expression));
   if(!this.isEquation(equation))throw Error('Invalid built-in Kerr equation '+key);
   this.env.set(key,equation);
   this.envConditions.set(key,[]);
  }
 }
 eval(ast){
  if(ast?.kind==='call'&&ast.name==='loadmetric'&&ast.args?.length===1&&ast.args[0]?.kind==='name'&&ast.args[0].value==='kerr'){
   this.ensureKerrEquations();
  }
  return super.eval(ast);
 }
 kerrDefinitions(){
  const specs=[['eqSigma','Sigma',['r','theta']],['eqDelta','Delta',['r']]];
  const defs=new Map();
  for(const [key,name,coords] of specs){
   const equation=this.env.get(key);
   if(!this.isEquation(equation))throw Error('Kerr needs '+key+' := '+name+'(...) = expression before metric(...).');
   const jet=this.jets.get(String(equation.lhs));
   if(!jet||jet.name!==name||JSON.stringify(jet.coords)!==JSON.stringify(coords)||jet.orders.some(x=>x!==0))
    throw Error(key+' must define '+name+'('+coords.join(',')+').');
   const rhs=String(equation.rhs);
   if(new RegExp('\\b(?:Sigma|Delta)\\s*\\(').test(rhs))throw Error('Kerr equation '+key+' is cyclic or unresolved.');
   defs.set(name,{coords,ast:parse(rhs)});
  }
  return defs;
 }
 defineMetric(args){
  if(args.length!==1&&args.length!==2)return super.defineMetric(args);
  const original=args[args.length-1];
  const contains=(node)=>{
   if(!node||typeof node!=='object')return false;
   if(node.kind==='call'&&(node.name==='Sigma'||node.name==='Delta'))return true;
   return contains(node.a)||contains(node.b)||(node.args||node.items||[]).some(contains);
  };
  if(!contains(original))return super.defineMetric(args);
  const definitions=this.kerrDefinitions();
  const change=node=>{
   if(!node||typeof node!=='object')return node;
   if(node.kind==='call'&&definitions.has(node.name)){
    const def=definitions.get(node.name);
    if(node.args.length!==def.coords.length||node.args.some((arg,i)=>arg.kind!=='name'||arg.value!==def.coords[i]))
     throw Error('Expected '+node.name+'('+def.coords.join(',')+') in the Kerr metric.');
    return def.ast;
   }
   if(node.kind==='call')return {...node,args:node.args.map(change)};
   if(node.kind==='list')return {...node,items:node.items.map(change)};
   if(node.kind==='binary')return {...node,a:change(node.a),b:change(node.b)};
   if(node.kind==='unary')return {...node,a:change(node.a)};
   return node;
  };
  const rewritten=args.map((arg,i)=>i===args.length-1?change(arg):arg);
  return super.defineMetric(rewritten);
 }
}
root.TensorKernel=EditableMetrics046RC2;
})(globalThis);
