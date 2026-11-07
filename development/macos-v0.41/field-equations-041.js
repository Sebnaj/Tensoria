/* Tensoria v0.41: conservative, bounded PDE and rank-two field-equation tools.
 * Every reduction is algebraically checked; no claim of differential-ideal completeness.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class FieldEquations041 extends Parent {
 fieldTensor041(ast){
  if(ast.kind!=='name')throw Error('Tensor must be a name, such as Einstein, Ricci, or a defined rank-two tensor.');
  let t;
  if(ast.value==='Einstein'||ast.value==='Ricci')t=this.curvatureTensor(ast.value);
  else t=this.tensors.get(ast.value);
  if(!t)throw Error('Undefined tensor '+ast.value+'.');
  if(t.variance?.length!==2)throw Error('Field component extraction requires a rank-two tensor.');
  if(!this.dimension||this.dimension>4)throw Error('Field component extraction supports dimensions 2 through 4.');
  for(const condition of t.conditions||[])this.activeConditions.add(condition);
  return t;
 }
 fieldResidual041(eq){
  if(!this.isEquation(eq))throw Error('Expected an equation.');
  return this.rational('('+eq.lhs+')-('+eq.rhs+')');
 }
 independent041(equations){
  if(!Array.isArray(equations)||equations.length>128||!equations.every(x=>this.isEquation(x)))throw Error('Provide a list of at most 128 equations.');
  const seen=new Set(),out=[];
  for(const eq of equations){
   const residual=this.fieldResidual041(eq);
   if(residual==='0')continue;
   const opposite=this.rational('-('+residual+')');
   if(seen.has(residual)||seen.has(opposite))continue;
   seen.add(residual);out.push(eq);
  }
  return out;
 }
 rules041(value,limit=64){
  if(!Array.isArray(value)||value.length>limit||!value.every(r=>this.isEquation(r)))throw Error('Provide a list of at most '+limit+' derivative equations.');
  const mapping=new Map();
  for(const rule of value){
   if(!/^TWJET\d+$/.test(rule.lhs))throw Error('A PDE substitution target must be a function or a partial derivative.');
   if(!this.jets.has(rule.lhs))throw Error('Unknown PDE jet target.');
   if(mapping.has(rule.lhs)){
    if(this.rational('('+mapping.get(rule.lhs)+')-('+rule.rhs+')')==='0')continue;
    throw Error('Conflicting PDE rules for '+this.text(rule.lhs)+'.');
   }
   if(this.containsDeep(rule.rhs,rule.lhs))throw Error('Self-referential PDE rule for '+this.text(rule.lhs)+'.');
   mapping.set(rule.lhs,rule.rhs);
  }
  // All rules are simultaneous. Reject indirect cycles rather than silently
  // substituting once and producing a misleading, order-dependent answer.
  const visiting=new Set(),done=new Set();
  const visit=id=>{
   if(done.has(id))return;
   if(visiting.has(id))throw Error('Cyclic PDE substitution rules are unsupported.');
   visiting.add(id);
   const value=mapping.get(id);
   for(const next of value.match(/\bTWJET\d+\b/g)||[])if(mapping.has(next))visit(next);
   visiting.delete(id);done.add(id);
  };
  for(const id of mapping.keys())visit(id);
  return mapping;
 }
 applyRules041(value,mapping){
  const simplify=expr=>this.rational(this.substituteMany(this.scalar(expr),mapping));
  if(this.isEquation(value))return this.equation(simplify(value.lhs),simplify(value.rhs),[...this.activeConditions,...(value.conditions||[])]);
  if(Array.isArray(value))return value.map(v=>this.applyRules041(v,mapping));
  return simplify(value);
 }
 compatibility041(args){
  if(args.length!==4)throw Error('Use pdecompatibility(diff(f(t,x),t)=A,diff(f(t,x),x)=B,t,x).');
  const first=this.eval(args[0]),second=this.eval(args[1]);
  if(!this.isEquation(first)||!this.isEquation(second))throw Error('Compatibility needs two PDE equations.');
  const v1=args[2],v2=args[3];
  if(v1.kind!=='name'||v2.kind!=='name'||v1.value===v2.value)throw Error('Supply two distinct coordinate names.');
  if(!/^TWJET\d+$/.test(first.lhs)||!/^TWJET\d+$/.test(second.lhs))throw Error('The partial derivatives must be isolated on the left.');
  const a=this.jets.get(first.lhs),b=this.jets.get(second.lhs);
  if(!a||!b||a.name!==b.name||a.coords.join('|')!==b.coords.join('|'))throw Error('PDEs must refer to the same function and coordinates.');
  const i=a.coords.indexOf(v1.value),j=a.coords.indexOf(v2.value);
  if(i<0||j<0||i===j)throw Error('Both coordinates must appear in the function arguments.');
  if(a.orders[i]!==1||b.orders[j]!==1||a.orders.some((v,k)=>k!==i&&v!==0)||b.orders.some((v,k)=>k!==j&&v!==0))throw Error('Compatibility currently requires two isolated first partial derivatives.');
  return this.equation(this.derivative(first.rhs,v2.value),this.derivative(second.rhs,v1.value),[...this.activeConditions]);
 }
 eval(ast){
  if(ast.kind==='call'&&ast.name==='fieldcomponents'){
   if(ast.args.length!==1)throw Error('Use fieldcomponents(Einstein), fieldcomponents(Ricci), or fieldcomponents(T).');
   const t=this.fieldTensor041(ast.args[0]);
   const out=[];
   for(let i=0;i<this.dimension;i++)for(let j=0;j<this.dimension;j++)out.push(this.rational(this.at(t.data,[i,j])));
   return out;
  }
  if(ast.kind==='call'&&ast.name==='fieldequations'){
   if(ast.args.length<2||ast.args.length>3)throw Error('Use fieldequations(Einstein,0) or fieldequations(Einstein,T,kappa).');
   const left=this.fieldTensor041(ast.args[0]);
   const vacuum=ast.args[1].kind==='number'&&ast.args[1].value==='0';
   const right=vacuum?null:this.fieldTensor041(ast.args[1]);
   if(right&&left.variance.join(',')!==right.variance.join(','))throw Error('Field tensors must have matching index variance.');
   const scale=ast.args.length===3?this.scalar(this.eval(ast.args[2])):'1';
   if(this.containsDeep(scale,'TWJET'))throw Error('Field coupling must be a scalar expression.');
   const equations=[];
   for(let i=0;i<this.dimension;i++)for(let j=0;j<this.dimension;j++){
    const a=this.rational(this.at(left.data,[i,j]));
    const b=vacuum?'0':this.rational('('+scale+')*('+this.at(right.data,[i,j])+')');
    equations.push(this.equation(a,b,[...this.activeConditions]));
   }
   return this.independent041(equations);
  }
  if(ast.kind==='call'&&ast.name==='fieldresiduals'){
   if(ast.args.length!==1||ast.args[0].kind!=='list')throw Error('Use fieldresiduals([equation,...]).');
   const eqs=this.eval(ast.args[0]);
   if(!Array.isArray(eqs)||eqs.length>128)throw Error('At most 128 equations per reduction.');
   return eqs.map(e=>this.fieldResidual041(e));
  }
  if(ast.kind==='call'&&ast.name==='independenteqs'){
   if(ast.args.length!==1||ast.args[0].kind!=='list')throw Error('Use independenteqs([equation,...]).');
   return this.independent041(this.eval(ast.args[0]));
  }
  if(ast.kind==='call'&&ast.name==='pdeprolong'){
   if(ast.args.length!==3)throw Error('Use pdeprolong(equation,variable,order).');
   const equation=this.eval(ast.args[0]);
   if(!this.isEquation(equation))throw Error('pdeprolong requires an equation.');
   const variable=ast.args[1],order=ast.args[2];
   if(variable.kind!=='name')throw Error('Differentiation variable must be a symbol.');
   if(order.kind!=='number'||!/^\d+$/.test(order.value)||Number(order.value)>4)throw Error('Differentiation order must be an integer 0–4.');
   let lhs=equation.lhs,rhs=equation.rhs;
   for(let n=0;n<Number(order.value);n++){lhs=this.derivative(lhs,variable.value);rhs=this.derivative(rhs,variable.value);}
   return this.equation(lhs,rhs,[...this.activeConditions,...(equation.conditions||[])]);
  }
  if(ast.kind==='call'&&ast.name==='pdeprolongrules'){
   if(ast.args.length!==2)throw Error('Use pdeprolongrules([derivative=rhs,...],[coordinate,...]).');
   const rules=this.eval(ast.args[0]);
   const coords=ast.args[1];
   if(coords.kind!=='list'||coords.items.length>4||coords.items.some(x=>x.kind!=='name'))throw Error('Provide up to four coordinate symbols.');
   this.rules041(rules);
   const out=[...rules];
   if(out.length*(coords.items.length+1)>64)throw Error('Prolonged PDE rule set exceeds 64 equations.');
   for(const rule of rules)for(const variable of coords.items){
    const lhs=this.derivative(rule.lhs,variable.value);
    const rhs=this.derivative(rule.rhs,variable.value);
    if(!/^TWJET\d+$/.test(lhs))throw Error('Prolonged left-hand side is not an isolated partial derivative.');
    out.push(this.equation(lhs,rhs,[...this.activeConditions]));
   }
   return out;
  }
  if(ast.kind==='call'&&(ast.name==='pdecompatibility'||ast.name==='pdecheck')){
   const condition=this.compatibility041(ast.args);
   if(ast.name==='pdecompatibility')return condition;
   const residual=this.fieldResidual041(condition);
   if(residual==='0')return 'Mixed-partial compatibility verified: 0 = 0.';
   if(/^[+-]?\d+(?:\/\d+)?$/.test(residual))throw Error('Incompatible PDEs: nonzero mixed-partial residual '+residual+'.');
   return condition;
  }
  if(ast.kind==='call'&&ast.name==='pdesubstitute'){
   if(ast.args.length!==2)throw Error('Use pdesubstitute(expression,[derivative=expression,...]).');
   const value=this.eval(ast.args[0]),mapping=this.rules041(this.eval(ast.args[1]));
   return this.applyRules041(value,mapping);
  }
  if(ast.kind==='call'&&ast.name==='fieldreduce'){
   if(ast.args.length!==2)throw Error('Use fieldreduce([equation,...],[derivative=expression,...]).');
   const eqs=this.eval(ast.args[0]),mapping=this.rules041(this.eval(ast.args[1]));
   if(!Array.isArray(eqs)||eqs.length>128||!eqs.every(e=>this.isEquation(e)))throw Error('fieldreduce needs at most 128 equations.');
   return this.independent041(eqs.map(e=>this.applyRules041(e,mapping)));
  }
  return super.eval(ast);
 }
}
root.TensorKernel=FieldEquations041;
})(globalThis);
