/* Tensoria 0.32a: bounded algebra transformations, layered over the v0.31d kernel.
 * All state is worksheet-local and persists in snapshots. No abstract tensor rules. */
(function(root){
'use strict';
const Parent=root.TensorKernel, parse=root.parseTensor;
const LEVELS=new Set(['none','basic','advanced']);
class Algebra032a extends Parent {
 reset(){super.reset();this.simplificationLevel='basic';this.algebraMaxCharacters=120000;this.algebraMaxTerms=512;}
 call(name,...args){
   const r=super.call(name,...args);
   if(r.length>(this.algebraMaxCharacters||120000))throw Error('Algebra result exceeds the configured character limit. Try factor/collect on a smaller expression or increase algebralimits.');
   return r;
 }
 countNodes(a){let count=1;for(const k of ['a','b'])if(a[k])count+=this.countNodes(a[k]);for(const c of a.args||a.items||[])count+=this.countNodes(c);return count;}
 guardedInput(a){const count=this.countNodes(a);if(count>this.algebraMaxTerms*8)throw Error('Expression exceeds the configured algebra complexity limit.');}
 normalForm(e){
   // Rational identities and elementary cancellations. This engine may display
   // sums of inverse powers rather than a single quotient (SymEngine notation).
   return this.rational(e);
 }
 fractionParts(e){
   // Decompose AST as a rational expression, preserving all denominator factors.
   // Unlike dividing the printed result, this handles x^-n, products and sums.
   const N=s=>this.norm(s), f=a=>{
     if(a.kind==='unary'){const [n,d]=f(a.a);return [a.op==='-'?N('-('+n+')'):n,d];}
     if(a.kind==='binary'){
       if(a.op==='^'){
         const exponent=Number(this.norm(this.astString(a.b)));
         if(Number.isInteger(exponent)&&Math.abs(exponent)<=32){let [n,d]=f(a.a);if(exponent<0)[n,d]=[d,n];return [N('('+n+')^'+Math.abs(exponent)),N('('+d+')^'+Math.abs(exponent))];}
       }
       if(['+','-','*','/'].includes(a.op)){
         const [n,d]=f(a.a),[v,w]=f(a.b);
         if(a.op==='*')return [N('('+n+')*('+v+')'),N('('+d+')*('+w+')')];
         if(a.op==='/')return [N('('+n+')*('+w+')'),N('('+d+')*('+v+')')];
         if(d===w)return [N('('+n+')'+a.op+'('+v+')'),d];
         return [N('('+n+')*('+w+')'+a.op+'('+v+')*('+d+')'),N('('+d+')*('+w+')')];
       }
     }
     return [this.astString(a),'1'];
   };
   let [n,d]=f(parse(e));
   if(n==='0')return ['0','1'];
   // Simplify the fraction as a whole, then decompose its canonical form.
   // Recursion is deliberately avoided; the WASM simplify function is bounded.
   const reduced=this.rational('('+n+')/('+d+')');
   [n,d]=f(parse(reduced));
   if(d==='0')throw Error('Rational expression has a zero denominator.');
   return [n,d];
 }
 coefficients(e,target){
   // Sparse polynomial in a single indeterminate; coefficients can be functions
   // and jets, but must not depend on target. Reject nonpolynomial cases.
   const max=this.algebraMaxTerms;
   const independent=a=>!this.containsDeep(this.astString(a),target);
   const add=(a,b,sgn=1)=>{const m=new Map(a);for(const [i,c] of b){const v=this.norm('('+(m.get(i)||'0')+')'+(sgn<0?'-':'+')+'('+c+')');if(v==='0')m.delete(i);else m.set(i,v);}if(m.size>max)throw Error('Polynomial exceeds configured term limit.');return m;};
   const mul=(a,b)=>{if(a.size*b.size>max*max)throw Error('Polynomial expansion exceeds configured complexity limit.');let o=new Map();for(const [i,x] of a)for(const [j,y] of b){if(i+j>max)throw Error('Polynomial degree exceeds configured limit.');o=add(o,new Map([[i+j,this.norm('('+x+')*('+y+')')]]));}return o;};
   const go=a=>{
     if(independent(a))return new Map([[0,this.astString(a)]]);
     if(a.kind==='name'&&a.value===target)return new Map([[1,'1']]);
     if(a.kind==='unary'){const v=go(a.a);return a.op==='-'?mul(new Map([[0,'-1']]),v):v;}
     if(a.kind==='binary'){
       if(a.op==='+'||a.op==='-')return add(go(a.a),go(a.b),a.op==='+'?1:-1);
       if(a.op==='*')return mul(go(a.a),go(a.b));
       if(a.op==='/'&&independent(a.b)){const d=this.astString(a.b);return new Map([...go(a.a)].map(([i,c])=>[i,this.norm('('+c+')/('+d+')')]));}
       if(a.op==='^'){
         const n=Number(this.astString(a.b));
         if(Number.isInteger(n)&&n>=0&&n<=max){const b=go(a.a);let o=new Map([[0,'1']]);for(let i=0;i<n;i++)o=mul(o,b);return o;}
       }
     }
     throw Error('coeff expects a polynomial in its target. Negative powers, target-dependent denominators and functions of the target are not polynomial.');
   };
   return go(parse(e));
 }
 trackDenominators(a){
   const walk=node=>{
     let d=null;
     if(node.kind==='binary'&&node.op==='/')d=node.b;
     if(node.kind==='binary'&&node.op==='^'&&Number(this.norm(this.astString(node.b)))<0)d=node.a;
     if(d){const expr=this.scalar(this.eval(d));if(this.norm(expr)==='0')throw Error('Division by zero in the original expression.');
       if(!/^[0-9.]+$/.test(expr)&&!/^[-+]?\d+(?:\.\d+)?$/.test(expr))this.activeConditions.add(this.norm(expr));
     }
     for(const x of [node.a,node.b,...(node.args||[]),...(node.items||[])])if(x)walk(x);
   };walk(a);
 }
 guardExpansionAST(a){
   const visit=node=>{if(node.kind==='binary'&&node.op==='^'&&node.a.kind==='binary'&&['+','-'].includes(node.a.op)){const degree=Number(this.astString(node.b));if(Number.isInteger(degree)&&degree>20)throw Error('Expansion of a high-degree sum was refused. Increase complexity carefully or use factor/collect.');}for(const c of [node.a,node.b,...(node.args||[]),...(node.items||[])])if(c)visit(c);};visit(a);
 }
 safeExpand(e){
   const a=parse(e);this.guardedInput(a);
   // Explicit safeguard against a large multinomial expansion.
   const visit=node=>{if(node.kind==='binary'&&node.op==='^'&&node.a.kind==='binary'&&['+','-'].includes(node.a.op)){
     const degree=Number(this.astString(node.b));if(Number.isInteger(degree)&&degree>20)throw Error('Expansion of a high-degree sum was refused. Increase complexity carefully or use factor/collect.');
   }for(const c of [node.a,node.b,...(node.args||[]),...(node.items||[])])if(c)visit(c);};visit(a);
   return this.norm(e);
 }
  // Bounded selective expansion: distribute only sums containing the chosen atom.
  // Other additive branches retain their structure rather than being fully expanded.
  selectiveExpand(expr,target){
    const has=node=>this.containsDeep(this.astString(node),target);
    const render=node=>{
      if(!has(node))return this.astString(node);
      if(node.kind==='binary'){
        const x=render(node.a),y=render(node.b);
        if(node.op==='*'){
          const distribute=(side,other)=>{
            if(side.kind==='binary'&&['+','-'].includes(side.op)&&has(side)){
              return '(('+render(side.a)+')*('+other+'))'+side.op+'(('+render(side.b)+')*('+other+'))';
            }
            return null;
          };
          return distribute(node.a,y)||distribute(node.b,x)||'(('+x+')*('+y+'))';
        }
        if(node.op==='^'&&has(node.a)&&node.a.kind==='binary'&&['+','-'].includes(node.a.op)){
          const degree=Number(this.astString(node.b));
          if(Number.isInteger(degree)&&degree>20)throw Error('Selective expansion exceeds degree 20.');
          return this.safeExpand(this.astString(node));
        }
        return '(('+x+')'+node.op+'('+y+'))';
      }
      if(node.kind==='unary')return node.op+'('+render(node.a)+')';
      return this.astString(node);
    };
    const ast=parse(expr);this.guardedInput(ast);
    const out=render(ast);
    if(out.length>this.algebraMaxCharacters)throw Error('Selective expansion exceeds the configured character limit.');
    return out;
  }
  // Combine the two terms of a simple Leibniz rule, checking equality using
  // the actual differentiator before returning the unevaluated display form.
  combineProductRule(expr){
    const ast=parse(expr);
    if(ast.kind!=='binary'||ast.op!=='+')return expr;
    const candidates=[];
    for(const jet of this.jets.values()){
      if(!jet.orders.some(Boolean))continue;
      if(jet.coords.length!==1||jet.orders[0]!==1)continue;
      const d=this.jet(jet.name,jet.coords,jet.orders);
      const base=this.jet(jet.name,jet.coords,[0]);
      if(this.containsDeep(expr,d))candidates.push({base,d,coord:jet.coords[0]});
    }
    // A and B may have the same derivative order, but distinct identities.
    for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
      const a=candidates[i],b=candidates[j];
      if(a.coord!==b.coord)continue;
      const product='('+a.base+')*('+b.base+')';
      const expanded=this.derivative(product,a.coord);
      if(this.norm('('+expr+')-('+expanded+')')==='0')return 'diff('+product+','+a.coord+')';
    }
    return expr;
  }
 eval(a){
   if(a.kind==='call'){
     const n=a.name,args=a.args;
     if(n==='simplification'){
       if(args.length!==1||args[0].kind!=='name'||!LEVELS.has(args[0].value))throw Error('Use simplification(none), simplification(basic), or simplification(advanced).');
       this.simplificationLevel=args[0].value;return 'Simplification level: '+this.simplificationLevel;
     }
     if(n==='algebralimits'){
       if(args.length!==2)throw Error('Use algebralimits(maxCharacters,maxTerms).');
       const [chars,terms]=args.map(x=>Number(this.scalar(this.eval(x))));
       if(!Number.isInteger(chars)||chars<1000||chars>120000||!Number.isInteger(terms)||terms<16||terms>4096)throw Error('algebralimits accepts 1000–120000 characters and 16–4096 terms.');
       this.algebraMaxCharacters=chars;this.algebraMaxTerms=terms;return 'Algebra limits: '+chars+' characters, '+terms+' terms';
     }
     if(n==='solve'){
       if(args.length!==2)throw Error('Use solve(equation, target), or solve([eq1,eq2],[x,y]).');
       if(args[0].kind==='list'||args[1].kind==='list') {
         if(args[0].kind!=='list'||args[1].kind!=='list')throw Error('Linear systems require two lists: solve([equations],[variables]).');
         const equations=this.eval(args[0]),targets=args[1].items.map(x=>this.scalar(this.eval(x)));
         if(!Array.isArray(equations)||equations.length!==2||targets.length!==2||new Set(targets).size!==2||targets.some(x=>!/^[A-Za-z_]\w*$/.test(x)))throw Error('This version supports two linear equations in two distinct unknowns.');
         const exprs=equations.map(eq=>this.isEquation(eq)?this.norm('('+eq.lhs+')-('+eq.rhs+')'):this.scalar(eq));
         const coeff=exprs.map(e=>targets.map(t=>this.norm(this.call('differentiate',e,t))));
         for(const row of coeff)for(const c of row)if(targets.some(t=>this.containsDeep(c,t)))throw Error('The system is not linear in its targets.');
         const constants=exprs.map(e=>this.norm(this.substituteMany(e,new Map(targets.map(t=>[t,'0'])))));
         for(const c of constants)if(targets.some(t=>this.containsDeep(c,t)))throw Error('Cannot isolate the linear system.');
         for(let i=0;i<2;i++){
           const reconstructed=this.norm('('+exprs[i]+')-(('+coeff[i][0]+')*'+targets[0]+'+('+coeff[i][1]+')*'+targets[1]+'+('+constants[i]+'))');
           if(reconstructed!=='0')throw Error('The equation does not have the required linear structure.');
         }
         const [a,b]=coeff[0],[c,d]=coeff[1];
         const determinant=this.norm('('+a+')*('+d+')-('+b+')*('+c+')');
         if(determinant==='0')throw Error('The system is singular; this solver requires a unique solution.');
         if(!/^[+\-\d.()/* ]+$/.test(determinant))this.activeConditions.add(determinant);
         const x=this.rational('(-('+constants[0]+')*('+d+')+('+b+')*('+constants[1]+'))/('+determinant+')');
         const y=this.rational('(-('+a+')*('+constants[1]+')+('+constants[0]+')*('+c+'))/('+determinant+')');
         return [this.equation(targets[0],x,[...this.activeConditions]),this.equation(targets[1],y,[...this.activeConditions])];
       }
       // Symbolic affine equations are handled by the same domain-aware

       // Symbolic affine equations are handled by the same domain-aware
       // isolation logic as isolate(); let SymEngine handle other equations.
       // Never silently discard division-by-zero restrictions.
       const v=this.eval(args[0]),target=this.scalar(this.eval(args[1]));
       const original=this.isEquation(v)?v:this.equation(this.scalar(v),'0');
       const conditionsBefore=new Set(this.activeConditions);
       try {
         const isolated=this.isolate(original,target);
         return '['+isolated.rhs+']';
       } catch(error) {
         this.activeConditions=conditionsBefore;
         // A nonlinear equation may still be solvable by the established
         // SymEngine backend; only fall back for unsupported affine isolation.
         if(/linear|linearity|unique linear|target is absent|Could not verify/.test(String(error.message))) {
           return super.eval(a);
         }
         throw error;
       }
     }
     if(n==='subs_equiv'){
       if(args.length!==2)throw Error('Use subs_equiv(lhs=rhs,expression).');
       const rule=this.eval(args[0]);
       if(!this.isEquation(rule))throw Error('subs_equiv requires one equation as the replacement rule.');
       const value=this.eval(args[1]);
       const lhs=rule.lhs,rhs=rule.rhs;
       const transform=e=>{
         const ast=parse(e);this.guardedInput(ast);
         let attempts=0;
         const equivalent=node=>{
           const candidate=this.astString(node);
           if(candidate===lhs)return true;
           if(++attempts>64||candidate.length>6000)return false;
           try{return this.norm('('+candidate+')-('+lhs+')')==='0';}catch{return false;}
         };
         const rewrite=node=>{
           if(equivalent(node))return '('+rhs+')';
           if(node.kind==='binary')return '('+rewrite(node.a)+')'+node.op+'('+rewrite(node.b)+')';
           if(node.kind==='unary')return node.op+'('+rewrite(node.a)+')';
           if(node.kind==='call')return node.name+'('+node.args.map(rewrite).join(',')+')';
           return this.astString(node);
         };
         return this.norm(rewrite(ast));
       };
       return this.mapValue(value,transform);
     }
     if(n==='combine'){
       if(args.length!==2||args[1].kind!=='name'||args[1].value!=='productrule')
         throw Error('Use combine(expression,productrule). Currently only the two-term Leibniz rule is supported.');
       return this.mapValue(this.eval(args[0]),e=>this.combineProductRule(e));
     }
     if(['normal','cancel','numer','denom','coeff','expand','factor','simplify','collect'].includes(n)){
       if(n==='coeff'){
         if(args.length!==3)throw Error('Use coeff(expression, symbol, nonnegativeDegree).');
         const expr=this.eval(args[0]),t=this.scalar(this.eval(args[1])),degree=Number(this.scalar(this.eval(args[2])));
         if(!/^[A-Za-z_]\w*$/.test(t)||!Number.isInteger(degree)||degree<0||degree>this.algebraMaxTerms)throw Error('coeff expects a symbol and a nonnegative integer degree.');
         return this.mapValue(expr,e=>this.coefficients(e,t).get(degree)||'0');
       }
       if(n==='collect')return super.eval(a);
       if(['expand','factor'].includes(n)&&args.length===2){
         const val=this.eval(args[0]),target=this.scalar(this.eval(args[1]));
         if(!/^[A-Za-z_]\w*$/.test(target))throw Error('Selective transformations expect a symbol, function or derivative target.');
         return this.mapValue(val,e=>n==='expand'?this.selectiveExpand(e,target):this.collect(e,[target]));
       }
       if(args.length!==1)throw Error(n+' expects one argument.');
       if(n==='expand')this.guardExpansionAST(args[0]);
       if(['normal','cancel','numer','denom'].includes(n))this.trackDenominators(args[0]);
       const value=this.eval(args[0]);
       return this.mapValue(value,e=>{
         if(n==='normal'||n==='cancel')return this.normalForm(e);
         if(n==='numer'||n==='denom')return this.fractionParts(e)[n==='numer'?0:1];
         if(n==='expand')return this.safeExpand(e);
         if(n==='factor')return this.betterFactor(e);
         if(this.simplificationLevel==='none')return this.norm(e);
         if(this.simplificationLevel==='advanced')return this.betterSimplify(e,true);
         return this.normalForm(e);
       });
     }
   }
   return super.eval(a);
 }
}
root.TensorKernel=Algebra032a;
})(globalThis);
