/* Tensoria v0.41: conservative, bounded PDE and rank-two field-equation tools.
 * Every reduction is algebraically checked; no claim of differential-ideal completeness.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class FieldEquations041 extends Parent {
 fieldHasTensor041(ast){
  if(ast?.kind==='name')return ['g','Einstein','Ricci'].includes(ast.value)||this.tensors.has(ast.value);
  if(ast?.kind==='binary'&&['+','-'].includes(ast.op))return this.fieldHasTensor041(ast.a)&&this.fieldHasTensor041(ast.b);
  if(ast?.kind==='binary'&&ast.op==='*')return this.fieldHasTensor041(ast.a)!==this.fieldHasTensor041(ast.b);
  return false;
 }
 fieldTensor041(ast){
  if(!this.dimension||this.dimension<2||this.dimension>4)throw Error('Field component extraction requires a metric and dimension 2–4.');
  if(ast?.kind==='binary'&&['+','-'].includes(ast.op)){
   const left=this.fieldTensor041(ast.a),right=this.fieldTensor041(ast.b);
   if(left.variance.join(',')!==right.variance.join(','))throw Error('Tensor addition requires matching index variance.');
   const data=this.build(2,ix=>this.rational('('+this.at(left.data,ix)+')'+ast.op+'('+this.at(right.data,ix)+')'));
   return {data,variance:left.variance,conditions:[...left.conditions,...right.conditions]};
  }
  if(ast?.kind==='binary'&&ast.op==='*'){
   const a=this.fieldHasTensor041(ast.a),b=this.fieldHasTensor041(ast.b);
   if(a===b)throw Error('Tensor scaling requires exactly one rank-two tensor and one scalar.');
   const tensor=this.fieldTensor041(a?ast.a:ast.b);
   const factor=this.scalar(this.eval(a?ast.b:ast.a));
   const data=this.build(2,ix=>this.rational('('+factor+')*('+this.at(tensor.data,ix)+')'));
   return {data,variance:tensor.variance,conditions:[...tensor.conditions]};
  }
  if(ast?.kind!=='name')throw Error('Use a rank-two tensor name or a linear combination, such as Einstein+Lambda*g.');
  let t;
  if(ast.value==='g'){
   this.metricData(false);
   t={data:this.geometry.matrix,variance:[false,false],conditions:this.geometry.conditions||[]};
  }else if(ast.value==='Einstein'||ast.value==='Ricci')t=this.curvatureTensor(ast.value);
  else t=this.tensors.get(ast.value);
  if(!t)throw Error('Undefined tensor '+ast.value+'.');
  if(t.variance?.length!==2)throw Error('Field component extraction requires a rank-two tensor.');
  for(const condition of t.conditions||[])this.activeConditions.add(condition);
  return t;
 }
 fieldResidual041(eq){
  if(!this.isEquation(eq))throw Error('Expected an equation.');
  return this.rational('('+eq.lhs+')-('+eq.rhs+')');
 }
 independent041(equations){
  if(!Array.isArray(equations)||equations.length>128||!equations.every(x=>this.isEquation(x)))throw Error('Provide a list of at most 128 equations.');
  const seen=new Set(),out=[],zeroSymbols=[];
  for(const eq of equations){
   const residual=this.fieldResidual041(eq);
   if(residual==='0')continue;
   const opposite=this.rational('-('+residual+')');
   if(seen.has(residual)||seen.has(opposite))continue;
   // A previously retained equation q=0 makes every polynomial multiple
   // of q redundant, even when geometric factors differ by coordinates.
   // collect() rejects q-dependent denominators and non-polynomial powers,
   // avoiding a false conclusion after division by a vanishing expression.
   const implied=zeroSymbols.some(q=>{
    try{
     const polynomial=this.collect(residual,[q]);
     const constant=this.rational(this.substituteMany(polynomial,new Map([[q,'0']])));
     return constant==='0';
    }catch{return false;}
   });
   if(implied)continue;
   seen.add(residual);out.push(eq);
   if(/^[A-Za-z_][A-Za-z_0-9]*$/.test(residual))zeroSymbols.push(residual);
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
   // Preserve tensor rank and row/column positions in the public result.
   // Returning a flat vector loses the 2D structure and renders as one line.
   // Nested arrays are formatted as a pmatrix by the existing kernel.tex().
   const matrix=[];
   for(let i=0;i<this.dimension;i++){
    const row=[];
    for(let j=0;j<this.dimension;j++)row.push(this.rational(this.at(t.data,[i,j])));
    matrix.push(row);
   }
   return matrix;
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
  if(ast.kind==='call'&&ast.name==='fieldbasis'){
   if(ast.args.length!==2||ast.args[1].kind!=='list')throw Error('Use fieldbasis([equation,...],[target,...]).');
   const equations=this.eval(ast.args[0]);
   const vars=ast.args[1].items.map(a=>this.scalar(this.eval(a)));
   if(!Array.isArray(equations)||!equations.length||equations.length>64||!equations.every(e=>this.isEquation(e)))throw Error('fieldbasis requires 1 to 64 equations.');
   if(!vars.length||vars.length>8||new Set(vars).size!==vars.length||vars.some(v=>!/^[a-zA-Z_]\w*$/.test(v)))throw Error('fieldbasis requires 1 to 8 distinct symbolic targets or derivatives.');
   const matrix=[];
   for(const equation of equations){
    const residual=this.fieldResidual041(equation);
    const row=vars.map(v=>this.rational(this.call('differentiate',residual,v)));
    if(row.some(a=>vars.some(v=>this.containsDeep(a,v))))throw Error('fieldbasis: nonlinear target dependence.');
    const constant=this.rational(this.substituteMany(residual,new Map(vars.map(v=>[v,'0']))));
    if(vars.some(v=>this.containsDeep(constant,v)))throw Error('fieldbasis: constant depends on targets.');
    const reconstructed=this.rational('('+residual+')-('+row.map((c,i)=>'('+c+')*('+vars[i]+')').join('+')+'+('+constant+'))');
    if(reconstructed!=='0')throw Error('fieldbasis: linear decomposition could not be verified.');
    matrix.push([...row,constant]);
   }
   const n=vars.length, numeric=e=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\/\d+)?$/.test(e);
   let rank=0;
   for(let col=0;col<n&&rank<matrix.length;col++){
    let pivot=-1;
    // Prefer a numeric pivot, so symbolic branch restrictions are not
    // introduced when a simple nonzero coefficient is available.
    for(let row=rank;row<matrix.length;row++){
     if(matrix[row][col]==='0')continue;
     if(pivot<0||numeric(matrix[row][col])){pivot=row;if(numeric(matrix[row][col]))break;}
    }
    if(pivot<0)continue;
    if(pivot!==rank)[matrix[pivot],matrix[rank]]=[matrix[rank],matrix[pivot]];
    const p=matrix[rank][col];
    if(!numeric(p))this.activeConditions.add(p);
    for(let row=rank+1;row<matrix.length;row++){
     const f=matrix[row][col];
     if(f==='0')continue;
     for(let k=col+1;k<=n;k++){
      matrix[row][k]=this.rational('('+p+')*('+matrix[row][k]+')-('+f+')*('+matrix[rank][k]+')');
      if(matrix[row][k].length>15000)throw Error('fieldbasis: symbolic elimination complexity limit exceeded.');
     }
     matrix[row][col]='0';
    }
    rank++;
   }
   const output=[];
   for(const row of matrix){
    if(row.every(x=>x==='0'))continue;
    if(row.slice(0,n).every(x=>x==='0')&&numeric(row[n]))throw Error('fieldbasis: inconsistent linear constraints.');
    const lhs=this.rational(row.slice(0,n).map((c,i)=>'('+c+')*('+vars[i]+')').join('+')+'+('+row[n]+')');
    output.push(this.equation(lhs,'0',[...this.activeConditions]));
   }
   return output;
  }
  if(ast.kind==='call'&&ast.name==='fieldresiduals'){
   if(ast.args.length!==1)throw Error('Use fieldresiduals([equation,...]) or fieldresiduals(fieldequations(...)).');
   const eqs=this.eval(ast.args[0]);
   if(!Array.isArray(eqs)||eqs.length>128)throw Error('At most 128 equations per reduction.');
   return eqs.map(e=>this.fieldResidual041(e));
  }
  if(ast.kind==='call'&&ast.name==='independenteqs'){
   if(ast.args.length!==1)throw Error('Use independenteqs([equation,...]) or independenteqs(fieldequations(...)).');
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
