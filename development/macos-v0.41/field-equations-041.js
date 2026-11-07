/* v0.41 bounded PDE substitution and equation-system utilities. */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class FieldEquations041 extends Parent {
 eval(ast){
  if(ast.kind==='call'&&ast.name==='fieldresiduals'){
   if(ast.args.length!==1||ast.args[0].kind!=='list')throw Error('Use fieldresiduals([equation,...]).');
   const equations=super.eval(ast.args[0]);
   if(equations.length>128)throw Error('At most 128 equations per reduction.');
   return equations.map(e=>{if(!this.isEquation(e))throw Error('fieldresiduals requires equations.');return this.rational('('+e.lhs+')-('+e.rhs+')');});
  }
  if(ast.kind==='call'&&ast.name==='independenteqs'){
   if(ast.args.length!==1||ast.args[0].kind!=='list')throw Error('Use independenteqs([equation,...]).');
   const equations=super.eval(ast.args[0]);
   if(equations.length>128)throw Error('At most 128 equations.');
   const independent=[],seen=new Set();
   for(const e of equations){
    if(!this.isEquation(e))throw Error('independenteqs requires equations.');
    const residual=this.rational('('+e.lhs+')-('+e.rhs+')');
    if(residual==='0')continue;
    const opposite=this.rational('-('+residual+')');
    if(seen.has(residual)||seen.has(opposite))continue;
    seen.add(residual);independent.push(e);
   }
   return independent;
  }
  if(ast.kind==='call'&&ast.name==='pdesubstitute'){
   if(ast.args.length!==2)throw Error('Use pdesubstitute(expression,[derivative=expression,...]).');
   const value=super.eval(ast.args[0]),rules=super.eval(ast.args[1]);
   if(!Array.isArray(rules)||rules.length>64||!rules.every(r=>this.isEquation(r)))throw Error('Provide a list of at most 64 substitution equations.');
   const mapping=new Map();
   for(const r of rules){
    if(!/^TWJET\\d+$/.test(r.lhs))throw Error('Each PDE rule must have a function or derivative on its left.');
    if(mapping.has(r.lhs))throw Error('Repeated PDE substitution target.');
    if(this.containsDeep(r.rhs,r.lhs))throw Error('Recursive PDE substitution is unsupported.');
    mapping.set(r.lhs,r.rhs);
   }
   const apply=e=>this.rational(this.substituteMany(e,mapping));
   if(this.isEquation(value))return this.equation(apply(value.lhs),apply(value.rhs),[...this.activeConditions]);
   if(Array.isArray(value))return value.map(v=>this.isEquation(v)?this.equation(apply(v.lhs),apply(v.rhs),[...this.activeConditions]):apply(this.scalar(v)));
   return apply(this.scalar(value));
  }
  return super.eval(ast);
 }
}
root.TensorKernel=FieldEquations041;
})(globalThis);
