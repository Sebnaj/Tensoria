/* Tensoria v0.43 — bounded algebra verification and field/PDE diagnostics. */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class Math043 extends Parent {
 eval(ast){
  if(ast?.kind!=='call')return super.eval(ast);
  const name=ast.name;
  if(name==='algebracheck'){
   if(ast.args.length!==2)throw Error('Use algebracheck(expression,comparison).');
   this.trackDenominators(ast.args[0]);this.trackDenominators(ast.args[1]);
   const left=this.eval(ast.args[0]),right=this.eval(ast.args[1]);
   if(this.isEquation(left)||this.isEquation(right)||Array.isArray(left)||Array.isArray(right))
    throw Error('algebracheck requires scalar expressions.');
   const a=this.scalar(left),b=this.scalar(right);
   if(a.length>8000||b.length>8000)throw Error('algebracheck exceeds the 8000-character limit.');
   const residual=this.rational('('+a+')-('+b+')');
   if(residual==='0')return 'Verified algebraic identity on the common domain of definition (denominators nonzero).';
   if(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\/\d+)?$/.test(residual))
    throw Error('Not an algebraic identity: exact nonzero residual '+this.text(residual)+'.');
   return 'Unresolved algebraic comparison: residual '+this.text(residual)+'. Equality was NOT verified.';
  }
  if(name==='fielddiagnose'){
   if(ast.args.length!==1)throw Error('Use fielddiagnose([equation,...]) or fielddiagnose(fieldequations(...)).');
   const equations=this.eval(ast.args[0]);
   if(!Array.isArray(equations)||equations.length>128||!equations.every(e=>this.isEquation(e)))
    throw Error('fielddiagnose requires at most 128 equations.');
   const residuals=equations.map(e=>this.fieldResidual041(e));
   const numeric=s=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\/\d+)?$/.test(s);
   const contradictions=residuals.filter(r=>r!=='0'&&numeric(r));
   if(contradictions.length)throw Error('Field system contains '+contradictions.length+' proven constant contradiction(s): '+contradictions.slice(0,3).map(x=>this.text(x)).join(', ')+'.');
   const reduced=this.independent041(equations);
   return 'Field diagnostics: '+equations.length+' equations; '+residuals.filter(x=>x==='0').length+' exactly zero residual(s); '+reduced.length+' nonredundant algebraic constraints. This does NOT prove differential independence.';
  }
  if(name==='fieldbasis'){
   const conditions=new Set(this.activeConditions);
   try{
    const result=super.eval(ast);
    if(Array.isArray(result)){
     const newPivots=[...this.activeConditions].filter(x=>!conditions.has(x));
     for(const pivot of newPivots)for(const eq of result){
      if(!this.isEquation(eq))continue;
      const r=this.fieldResidual041(eq);
      if(this.rational('('+r+')-('+pivot+')')==='0'||this.rational('('+r+')+('+pivot+')')==='0')
       throw Error('fieldbasis: inconsistent branch; an equation forces a nonzero pivot '+this.text(pivot)+' to vanish. Examine singular branches separately.');
     }
    }
    return result;
   }catch(error){this.activeConditions=conditions;throw error;}
  }
  if(name==='pdeprolongrules'){
   const rules=super.eval(ast);
   // Do not choose one of two conflicting equations for the same mixed jet.
   this.rules041(rules);
   return rules;
  }
  if(name==='pdechecksystem'){
   if(ast.args.length!==2||ast.args[0].kind!=='list'||ast.args[1].kind!=='list')
    throw Error('Use pdechecksystem([diff(f(t,x),t)=A,diff(f(t,x),x)=B],[t,x]).');
   const coords=ast.args[1].items.map(x=>x.kind==='name'?x.value:null);
   if(coords.length<2||coords.length>4||coords.includes(null)||new Set(coords).size!==coords.length)
    throw Error('Supply 2 to 4 distinct coordinates.');
   const eqs=this.eval(ast.args[0]);
   if(!Array.isArray(eqs)||eqs.length<2||eqs.length>24||!eqs.every(e=>this.isEquation(e)))
    throw Error('pdechecksystem requires 2 to 24 first-derivative equations.');
   const info=eqs.map(eq=>{
    if(!/^TWJET\d+$/.test(eq.lhs))throw Error('PDE first derivative must be isolated on the left.');
    const jet=this.jets.get(eq.lhs);
    if(!jet||!Array.isArray(jet.coords)||!Array.isArray(jet.orders))throw Error('Unknown PDE jet.');
    const indices=jet.orders.map((n,i)=>n===1?i:-1).filter(i=>i>=0);
    if(indices.length!==1||jet.orders.reduce((s,x)=>s+x,0)!==1)
     throw Error('pdechecksystem only compares FIRST partial derivatives.');
    const coordinate=jet.coords[indices[0]];
    if(!coords.includes(coordinate))throw Error('Missing derivative coordinate '+coordinate+'.');
    return {jet,coordinate};
   });
   const numeric=s=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\/\d+)?$/.test(s);
   const conditions=[];
   let comparable=0;
   for(let i=0;i<eqs.length;i++)for(let j=i+1;j<eqs.length;j++){
    if(info[i].jet.name!==info[j].jet.name||info[i].jet.coords.join('|')!==info[j].jet.coords.join('|'))continue;
    const r=info[i].coordinate===info[j].coordinate
      ?this.rational('('+eqs[i].rhs+')-('+eqs[j].rhs+')')
      :this.rational('('+this.derivative(eqs[i].rhs,info[j].coordinate)+')-('+this.derivative(eqs[j].rhs,info[i].coordinate)+')');
    if(++comparable>128)throw Error('pdechecksystem exceeds 128 comparisons.');
    if(r==='0')continue;
    if(numeric(r))throw Error('Incompatible PDE system: proven nonzero residual '+this.text(r)+'.');
    conditions.push(this.equation(r,'0',[...this.activeConditions]));
   }
   if(!comparable)throw Error('No comparable derivatives; no compatibility conclusion.');
   if(conditions.length)return this.independent041(conditions);
   return 'Necessary pairwise mixed-partial conditions verified for '+comparable+' comparison(s). This does not prove global integrability.';
  }
  return super.eval(ast);
 }
}
root.TensorKernel=Math043;
})(globalThis);
