/* Tensoria v0.51j — experimental canonical, factor-preserving geometry.
 * Loaded AFTER dependency-051i-experimental.js; BEFORE session.js.
 * This is NOT the default engine. No Kerr-specific simplifications.
 *
 * Goal: keep compact numerator/denominator structure during curvature
 * assembly, share repeated factors, and opportunistically simplify small
 * Ricci contributions before the complete sum over repeated indices.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const MAX_PARSE=4200, MAX_COLLECT=30000, MAX_CAS=3500;
const store=new WeakMap();
const ZERO=s=>s==='0'||s==='0.0'||s==='(0)'||s==='-0';
class CanonicalGeometry051j extends Parent{
 constructor(...args){super(...args);this._mode051j=false;}
 reset(){super.reset();this._mode051j=false;}
 _js051j(){
   const h=this.geometry;if(!h)throw Error('Define metric first.');
   let s=store.get(h);
   if(!s){s={parse:new Map(),sumHits:0,groups:0,factorHits:0,
      savings:0,smallCAS:0,attempts:0,chunkedRicci:0,
      largestInput:0,largestOutput:0};store.set(h,s);}
   return s;
 }
 _flush051j(){
   if(!this.geometry)return;
   store.delete(this.geometry);
   const s=this._state051i();s.memo.clear();s.pending.clear();s.chars=0;
 }
 _parse051j(expr){
   const source=String(expr);
   if(source.length>MAX_PARSE||!root.parseTensor)return null;
   const s=this._js051j();
   if(s.parse.has(source))return s.parse.get(source);
   let ast=null;
   try{ast=root.parseTensor(source);}catch{}
   if(s.parse.size>=256)s.parse.delete(s.parse.keys().next().value);
   s.parse.set(source,ast);
   return ast;
 }
 _print051j(ast){
   // Minimal yet precedence-safe serialization of *scalar* AST atoms.
   // This avoids huge repeated layers of parentheses in Kerr factors.
   const precedence={'+':10,'-':10,'*':20,'/':20,'^':30};
   const print=(a,parent=0,side='')=>{
     if(a.kind==='number'||a.kind==='name')return a.value;
     if(a.kind==='call')return a.name+'('+a.args.map(x=>print(x)).join(',')+')';
     if(a.kind==='unary'){
       const text=a.op+print(a.a,25,'right');
       return 25<parent?'('+text+')':text;
     }
     if(a.kind==='binary'){
       const p=precedence[a.op]||0;
       if(!p)throw Error('Unsupported factor operator.');
       // Addition/multiplication are associative as formal commutative
       // scalar expressions. Other ties require safe parentheses.
       const left=print(a.a,p,a.op==='^'?'left-power':'left');
       const rightParent=(a.op==='-'||a.op==='/'||a.op==='^')?p+1:p;
       const right=print(a.b,rightParent,'right');
       const text=left+a.op+right;
       return p<parent||(p===parent&&side==='left-power')?'('+text+')':text;
     }
     throw Error('Unsupported scalar AST atom.');
   };
   return print(ast);
 }
 _term051j(expr){
   const ast=this._parse051j(expr);if(!ast)return null;
   const factors=new Map(),MAX_FACTORS=35;
   let sign=1;
   const add=(name,exp)=>{
     if(!Number.isInteger(exp)||Math.abs(exp)>12||name.length>1000)return false;
     const next=(factors.get(name)||0)+exp;
     if(Math.abs(next)>12||factors.size>MAX_FACTORS)return false;
     if(!next)factors.delete(name);else factors.set(name,next);
     return true;
   };
   const visit=(a,exponent=1,depth=0)=>{
     if(depth>25)return false;
     if(a.kind==='unary'&&a.op==='-'){
       if(Math.abs(exponent)%2===1)sign*=-1;
       return visit(a.a,exponent,depth+1);
     }
     if(a.kind==='unary'&&a.op==='+')return visit(a.a,exponent,depth+1);
     if(a.kind==='binary'){
       if(a.op==='*')return visit(a.a,exponent,depth+1)&&visit(a.b,exponent,depth+1);
       if(a.op==='/')return visit(a.a,exponent,depth+1)&&visit(a.b,-exponent,depth+1);
       if(a.op==='^'&&a.b.kind==='number'){
         const p=Number(a.b.value);
         if(Number.isInteger(p)&&Math.abs(p)<=8)return visit(a.a,exponent*p,depth+1);
       }
     }
     if(a.kind==='number'&&a.value==='1')return true;
     return add(this._print051j(a),exponent);
   };
   if(!visit(ast))return null;
   const numerator=[],denominator=[];
   for(const [base,exponent] of [...factors].sort((a,b)=>a[0].localeCompare(b[0]))){
     const item= Math.abs(exponent)===1?'('+base+')':'('+base+')^'+Math.abs(exponent);
     (exponent>0?numerator:denominator).push(item);
   }
   const den=denominator.join('*')||'1';
   const num=numerator.join('*')||'1';
   return {num,den,sign,hasDen:den!=='1',factors:[...factors]};
 }
 _factor051j(items){
   if(items.length<2||items.length>120)return null;
   // Exact common positive multiplicative factors:
   // A*B + A*C -> A*(B+C). No distributive expansion is performed.
   const factors=items.map(([expr,weight])=>{
     const t=this._term051j(expr);
     if(!t||t.hasDen)return null;
     return {weight:weight*t.sign,positive:new Map(t.factors.filter(([,n])=>n>0))};
   });
   if(factors.some(x=>!x))return null;
   const common=new Map(factors[0].positive);
   for(let i=1;i<factors.length;i++){
     for(const [base,n] of common){
       const v=Math.min(n,factors[i].positive.get(base)||0);
       if(v===0)common.delete(base);else common.set(base,v);
     }
   }
   if(!common.size)return null;
   const termFrom=terms=>terms.map(([name,n])=>
     n===1?'('+name+')':'('+name+')^'+n).join('*')||'1';
   const factored=termFrom([...common].sort((a,b)=>a[0].localeCompare(b[0])));
   const rest=factors.map(({weight,positive})=>{
     const left=new Map(positive);
     for(const [base,n] of common){
       const rem=left.get(base)-n;
       if(rem)left.set(base,rem);else left.delete(base);
     }
     return [termFrom([...left].sort((a,b)=>a[0].localeCompare(b[0]))),weight];
   });
   // super._sum051i performs exact signed-term merging, but its guard
   // remains active for any unexpectedly large reduced expression.
   let inner;
   try{inner=super._sum051i(rest);}catch{return null;}
   if(ZERO(inner))return '0';
   return '('+factored+')*('+inner+')';
 }
 _protect051j(terms){
   if(typeof this.trackDenominators!=='function')return false;
   // Protect each original term separately: an oversized sum need not fit
   // in the expression parser merely to preserve domain restrictions.
   const seen=new Set();
   try{
     for(const [expr,coefficient] of terms){
       if(!coefficient||ZERO(expr)||seen.has(expr))continue;
       seen.add(expr);
       const ast=this._parse051j(expr);
       if(!ast)return false;
       this.trackDenominators(ast);
     }
     return true;
   }catch{return false;}
 }
 _sum051i(terms){
   if(!this._mode051j)return super._sum051i(terms);
   // Assemble the raw sum without triggering 0.51i's 18k guard yet.
   // A repeated denominator might allow a large sum to shrink drastically.
   // If that fails, the original guard still applies to the fallback.
   const occurrences=new Map();
   for(const [v,sign] of terms){
     if(!sign||ZERO(v))continue;
     const name=String(v);
     occurrences.set(name,(occurrences.get(name)||0)+sign);
   }
   const surviving=[...occurrences].filter(([,sign])=>sign);
   if(!surviving.length)return '0';
   const baseline=surviving.map(([v,sign])=>
     (sign<0?'-':'+')+(Math.abs(sign)===1?'':'('+Math.abs(sign)+')*')+'('+v+')'
   ).join('').replace(/^\+/,'');
   const st=this._js051j();st.attempts++;
   st.largestInput=Math.max(st.largestInput,baseline.length);
   if(baseline.length>MAX_COLLECT||terms.length>120||terms.length<2)
     return super._sum051i(terms);
   const groups=new Map();let protectedDenoms=false;
   for(const [expression,weight] of terms){
     if(!weight||ZERO(String(expression)))continue;
     const v=this._term051j(expression);
     if(!v)return super._sum051i(terms);
     protectedDenoms ||= v.hasDen;
     const sign=weight*v.sign;
     const key=v.den;
     let nums=groups.get(key);
     if(!nums){nums=[];groups.set(key,nums);}
     nums.push([v.num,sign]);
   }
   if(!groups.size)return baseline;
   // Domain-preserving cancellation: track denominators of the ORIGINAL
   // expression before any potentially removable poles are canceled.
   // If the underlying engine cannot track those domains, don't rewrite.
   if(protectedDenoms&&typeof this.trackDenominators!=='function')return super._sum051i(terms);
   const entries=[];
   for(const [den,numerators] of groups){
     let n;
     // Try exact common-factor extraction before triggering the full
     // guarded numerator sum.
     const extracted=this._factor051j(numerators);
     let plain;
     try{plain=super._sum051i(numerators);}catch(e){
       if(!extracted||extracted.length>18000)throw e;
     }
     if(extracted && extracted.length<=18000 &&
        (plain===undefined||extracted.length+2<plain.length)){
       n=extracted;st.factorHits++;
     }else n=plain===undefined?super._sum051i(numerators):plain;
     if(ZERO(n))continue;
     entries.push(den==='1'?[n,1]:['('+n+')/('+den+')',1]);
   }
   if(!entries.length){
     // A structural cancellation may remove a pole; keep its original
     // excluded denominator in activeConditions.
     if(protectedDenoms){
       if(!this._protect051j(terms))return super._sum051i(terms);
     }
     st.savings+=baseline.length-1;
     st.factorHits++;
     return '0';
   }
   const candidate=super._sum051i(entries);
   // Rewriting is used only when it actually reduces string growth.
   if(candidate.length>=baseline.length-2)return super._sum051i(terms);
   if(protectedDenoms){
     if(!this._protect051j(terms))return super._sum051i(terms);
   }
   st.groups+=groups.size;st.factorHits++;
   st.savings+=baseline.length-candidate.length;
   st.largestOutput=Math.max(st.largestOutput,candidate.length);
   return this._budget051i(candidate,'rational collection');
 }
 _clean051i(expression,stage){
   const raw=String(expression);
   if(!this._mode051j)return super._clean051i(raw,stage);
   const st=this._js051j();
   if(raw.length>MAX_COLLECT)return super._clean051i(raw,stage);
   let best=raw;
   // Stage-aware CAS: simplification time itself is a cost. Use compact,
   // bounded expressions only. A shorter output must still be an exact
   // backend transformation (not a heuristic numerical equality check).
   const methods=(raw.length>110&&raw.length<MAX_CAS)?
     ['simplify','factor']:raw.length<MAX_CAS?['simplify']:[];
   for(const op of methods){
     try{
       const next=this.call(op,best);st.smallCAS++;
       if(next.length<best.length){
         if(typeof this.trackDenominators==='function'){
           const ast=this._parse051j(best);
           if(ast)this.trackDenominators(ast);
         }
         st.savings+=best.length-next.length;best=next;
       }
     }catch(e){
       if((typeof WebAssembly!=='undefined'&&e instanceof WebAssembly.RuntimeError)||
         /memory access out of bounds|out of memory/i.test(String(e)))throw e;
     }
   }
   st.largestOutput=Math.max(st.largestOutput,best.length);
   return this._budget051i(best,stage);
 }
 _batch051j(terms,stage){
   const st=this._js051j();
   const chunks=[],size=terms.length;
   // Assemble *small* contributions by contracted index. Reduce each
   // chunk independently before assembling the outer sum. This preserves
   // cross-index cancellations because the outer sum is still combined.
   for(let i=0;i<size;i+=6){
     const batch=this._sum051i(terms.slice(i,i+6));
     if(!ZERO(batch))chunks.push([this._clean051i(batch,stage+' chunk'),1]);
   }
   return this._clean051i(this._sum051i(chunks),stage);
 }
 _ricciDirect051i(a,b){
   if(!this._mode051j)return super._ricciDirect051i(a,b);
   const st=this._js051j();st.chunkedRicci++;
   const cterms=[];
   for(let c=0;c<this.dimension;c++){
     const terms=[
       [this._diff051i(this._gamma051i(c,a,b),c),1],
       [this._diff051i(this._gamma051i(c,a,c),b),-1]
     ];
     for(let d=0;d<this.dimension;d++){
       terms.push([this._mul051i(this._gamma051i(c,c,d),this._gamma051i(d,a,b)),1]);
       terms.push([this._mul051i(this._gamma051i(c,b,d),this._gamma051i(d,a,c)),-1]);
     }
     const value=this._batch051j(terms,'direct Ricci index '+c);
     if(!ZERO(value))cterms.push([value,1]);
   }
   return this._batch051j(cterms,'direct Ricci');
 }
 _ricciTrace051i(a,b){
   if(!this._mode051j)return super._ricciTrace051i(a,b);
   const st=this._js051j();st.chunkedRicci++;
   const cterms=[];
   const traceTerm=this._diff051i(this._trace051i(a),b);
   if(!ZERO(traceTerm))cterms.push([traceTerm,-1]);
   for(let c=0;c<this.dimension;c++){
     const terms=[
       [this._diff051i(this._gamma051i(c,a,b),c),1],
       [this._mul051i(this._gamma051i(c,a,b),this._trace051i(c)),1]
     ];
     for(let d=0;d<this.dimension;d++)
       terms.push([this._mul051i(this._gamma051i(c,b,d),this._gamma051i(d,a,c)),-1]);
     const value=this._batch051j(terms,'trace Ricci index '+c);
     if(!ZERO(value))cterms.push([value,1]);
   }
   return this._batch051j(cterms,'trace Ricci');
 }
 _stats051j(){
   const s=this._js051j();
   return '0.51j enabled='+this._mode051j+
     ', rationalGroups='+s.groups+', structuralReductions='+s.factorHits+
     ', savedChars='+s.savings+', simplificationCalls='+s.smallCAS+
     ', RicciComponents='+s.chunkedRicci+', parsedCache='+s.parse.size+
     ', maximumInput='+s.largestInput+', maximumOutput='+s.largestOutput+
     '; 0.51i ['+this._stats051i()+']';
 }
 eval(ast){
   if(ast?.kind==='call'){
     if(ast.name==='geometry_mode051j'){
       if(ast.args.length!==1||ast.args[0].kind!=='name'||
         !['on','off'].includes(ast.args[0].value))
          throw Error('Use geometry_mode051j(on) or geometry_mode051j(off).');
       const on=ast.args[0].value==='on';
       if(on!==this._mode051j){
         this._flush051j();
         this._mode051j=on;
       }
       if(on)this._mode051i=true;
       return 'Canonical geometric algebra 0.51j '+(on?'enabled':'disabled');
     }
     if(ast.name==='geometry_stats051j'){
       if(ast.args.length)throw Error('Use geometry_stats051j().');
       return this._stats051j();
     }
     if(ast.name==='geometry_mode051i'&&this._mode051j){
       this._flush051j();
       this._mode051j=false;
     }
     if(['assume','clearassumptions','geometry_clearcache051i'].includes(ast.name))
       store.delete(this.geometry);
   }
   return super.eval(ast);
 }
}
root.TensorKernel=CanonicalGeometry051j;
})(globalThis);
