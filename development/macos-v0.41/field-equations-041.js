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
  if(ast.kind==='call'&&ast.name==='pdeprolong'){
   if(ast.args.length!==3)throw Error('Use pdeprolong(diff(f(t,x),t)=rhs,variable,order).');
   const equation=super.eval(ast.args[0]);
   if(!this.isEquation(equation))throw Error('pdeprolong requires an equation.');
   const variable=ast.args[1];
   if(variable.kind!=='name')throw Error('Differentiation variable must be a symbol.');
   const order=ast.args[2];
   if(order.kind!=='number'||!/^\d+$/.test(order.value)||Number(order.value)>4)throw Error('Differentiation order must be an integer from 0 to 4.');
   let lhs=equation.lhs,rhs=equation.rhs;
   for(let n=0;n<Number(order.value);n++){
    lhs=this.derivative(lhs,variable.value);
    rhs=this.derivative(rhs,variable.value);
   }
   return this.equation(lhs,rhs,[...this.activeConditions]);
  }
  if(ast.kind==='call'&&ast.name==='pdecompatibility'){
   if(ast.args.length!==4)throw Error('Use pdecompatibility(diff(f(t,x),t)=A,diff(f(t,x),x)=B,t,x).');
   const e1=super.eval(ast.args[0]),e2=super.eval(ast.args[1]);
   if(!this.isEquation(e1)||!this.isEquation(e2))throw Error('Compatibility requires two equations.');
   const v1=ast.args[2],v2=ast.args[3];
   if(v1.kind!=='name'||v2.kind!=='name'||v1.value===v2.value)throw Error('Provide two distinct coordinate names.');
   if(!/^TWJET\d+$/.test(e1.lhs)||!/^TWJET\d+$/.test(e2.lhs))throw Error('Equations must isolate partial derivatives.');
   const j1=this.jets.get(e1.lhs),j2=this.jets.get(e2.lhs);
   if(!j1||!j2||j1.name!==j2.name||j1.coords.join('|')!==j2.coords.join('|'))throw Error('Derivative rules must concern the same function and coordinates.');
   const axis1=j1.coords.findIndex(c=>c===v1.value),axis2=j1.coords.findIndex(c=>c===v2.value);
   if(axis1<0||axis2<0||axis1===axis2)throw Error('Both differentiation variables must be function coordinates.');
   const first=[...j1.orders],second=[...j2.orders];
   if(first[axis1]!==1||second[axis2]!==1||first.some((v,i)=>i!==axis1&&v!==0)||second.some((v,i)=>i!==axis2&&v!==0))throw Error('Requires two first partial derivative equations.');
   const left=this.derivative(e1.rhs,v2.value),right=this.derivative(e2.rhs,v1.value);
   return this.equation(left,right,[...this.activeConditions]);
  }
  if(ast.kind==='call'&&ast.name==='fieldreduce'){
   if(ast.args.length!==2)throw Error('Use fieldreduce([eq,...],[derivative=expression,...]).');
   const equations=super.eval(ast.args[0]),rules=super.eval(ast.args[1]);
   if(!Array.isArray(equations)||equations.length>128||!equations.every(e=>this.isEquation(e)))throw Error('fieldreduce requires up to 128 equations.');
   if(!Array.isArray(rules)||rules.length>64||!rules.every(e=>this.isEquation(e)))throw Error('fieldreduce requires a list of substitution equations.');
   const mapping=new Map();
   for(const rule of rules){
    if(!/^TWJET\d+$/.test(rule.lhs))throw Error('fieldreduce rules require a function or derivative target.');
    if(mapping.has(rule.lhs)||this.containsDeep(rule.rhs,rule.lhs))throw Error('Repeated or recursive reduction rule.');
    mapping.set(rule.lhs,rule.rhs);
   }
   const independent=[],seen=new Set();
   for(const eq of equations){
    const lhs=this.rational(this.substituteMany(eq.lhs,mapping));
    const rhs=this.rational(this.substituteMany(eq.rhs,mapping));
    const residual=this.rational('('+lhs+')-('+rhs+')');
    if(residual==='0')continue;
    const opposite=this.rational('-('+residual+')');
    if(seen.has(residual)||seen.has(opposite))continue;
    seen.add(residual);
    independent.push(this.equation(lhs,rhs,[...this.activeConditions]));
   }
   return independent;
  }
  if(ast.kind==='call'&&ast.name==='pdesubstitute'){
   if(ast.args.length!==2)throw Error('Use pdesubstitute(expression,[derivative=expression,...]).');
   const value=super.eval(ast.args[0]),rules=super.eval(ast.args[1]);
   if(!Array.isArray(rules)||rules.length>64||!rules.every(r=>this.isEquation(r)))throw Error('Provide a list of at most 64 substitution equations.');
   const mapping=new Map();
   for(const r of rules){
    if(!/^TWJET\d+$/.test(r.lhs))throw Error('Each PDE rule must have a function or derivative on its left.');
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
