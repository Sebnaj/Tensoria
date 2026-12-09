/* Tensoria 0.51l EXPERIMENTAL — general Laurent-monomial factor sharing.
 * Loaded AFTER canonical-051j-experimental.js and BEFORE session.js.
 * No Kerr, Vaidya or metric-name-specific rules. All transformations are
 * algebraic identities over the common domain of the original expressions.
 * This is a first bounded algebra milestone, NOT a full polynomial GCD,
 * derivative-definition engine or a solution to the Kerr WASM crash.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel,PARSE_BUDGET=7500,TERM_BUDGET=36;
const ZERO=x=>x==='0'||x==='(0)';
const cache=new WeakMap(),definitionRules=new WeakMap();
class FactorGeometry051k extends Parent{
  constructor(...args){super(...args);this._mode051k=false;this._rules051l=[];this._metricSignature051l=null;}
  reset(){super.reset();this._mode051k=false;this._rules051l=[];this._metricSignature051l=null;}
  _signature051l(){
    if(!this.geometry)return null;
    const g=this.geometry;
    return JSON.stringify([g.c||[],g.matrix||g.g||[]]);
  }
  _stats051k(){
    const s=cache.get(this.geometry)||{attempts:0,accepted:0,saved:0};
    return '0.51k enabled='+this._mode051k+', attempts='+s.attempts+
      ', factorizations='+s.accepted+', savedChars='+s.saved+', diagnostic='+(s.diagnostic||'none')+
      '; '+this._stats051j();
  }
  // 0.51j's public trackDenominators() re-evaluates AST denominator names
  // and rejects internal TWJET identifiers as reserved. Here expressions
  // are already evaluated scalar IR; track source exclusions without
  // re-evaluating names or expanding auxiliary metric functions.
  _trackInternalDomains051k(ast){
    const exclusions=[];
    const walk=(a,depth=0)=>{
      if(!a||depth>80)return depth<=80;
      if(a.kind==='binary'&&a.op==='/')exclusions.push(a.b);
      if(a.kind==='binary'&&a.op==='^'&&a.b.kind==='number'&&
         Number(a.b.value)<0)exclusions.push(a.a);
      for(const x of [a.a,a.b,...(a.args||[]),...(a.items||[])])
        if(x&&!walk(x,depth+1))return false;
      return exclusions.length<=120;
    };
    if(!walk(ast))return false;
    const conditions=[];
    for(const d of exclusions){
      let expr;try{expr=this._print051j(d);}catch{return false;}
      if(expr.length>1200)return false;
      const number=Number(expr);
      if(Number.isFinite(number)){
        if(number===0)throw Error('Division by zero in original expression.');
        continue;
      }
      conditions.push(expr);
    }
    if(!this.activeConditions||typeof this.activeConditions.add!=='function')
      return false;
    for(const expr of conditions)this.activeConditions.add(expr);
    return true;
  }
  _factorSum051k(source){
    const raw=String(source);
    if(!this._mode051k||raw.length<36||raw.length>PARSE_BUDGET||!this.geometry)return raw;
    let s=cache.get(this.geometry);
    if(!s){s={attempts:0,accepted:0,saved:0};cache.set(this.geometry,s);}
    s.attempts++;
    const ast=this._parse051j(raw);
    if(!ast)return raw;
    const terms=[];
    const flatten=(a,sign=1,depth=0)=>{
      if(depth>40)return false;
      if(a.kind==='unary'&&(a.op==='-'||a.op==='+'))
        return flatten(a.a,a.op==='-'?-sign:sign,depth+1);
      if(a.kind==='binary'&&a.op==='+')
        return flatten(a.a,sign,depth+1)&&flatten(a.b,sign,depth+1);
      if(a.kind==='binary'&&a.op==='-')
        return flatten(a.a,sign,depth+1)&&flatten(a.b,-sign,depth+1);
      terms.push([a,sign]);return terms.length<=TERM_BUDGET;
    };
    if(!flatten(ast)||terms.length<2)return raw;
    const parsed=[];
    for(const [a,sign] of terms){
      let t;
      try{t=this._term051j(this._print051j(a));}catch{return raw;}
      if(!t)return raw;
      parsed.push({factors:new Map(t.factors),sign:sign*t.sign});
    }
    // The Laurent-monomial gcd may contain negative exponents. That is
    // intentional: factoring 1/S^3 out of rational sums preserves structure.
    const common=new Map(parsed[0].factors);
    for(let i=1;i<parsed.length;i++)
      for(const [name,exp] of common){
        common.set(name,Math.min(exp,parsed[i].factors.get(name)||0));
      }
    for(const [name,exp] of common)if(!exp)common.delete(name);
    if(!common.size)return raw;
    const ordered=(map)=>[...map].filter(([,exp])=>exp).sort((a,b)=>a[0].localeCompare(b[0]));
    const factor=(map)=>{
      const num=[],den=[];
      for(const [name,exp] of ordered(map)){
        const v='('+name+')'+(Math.abs(exp)===1?'':'^'+Math.abs(exp));
        (exp>0?num:den).push(v);
      }
      const top=num.join('*')||'1',bottom=den.join('*')||'1';
      return bottom==='1'?top:'('+top+')/('+bottom+')';
    };
    const residual=[];
    for(const {factors,sign} of parsed){
      const remaining=new Map(factors);
      for(const [name,exp] of common){
        const next=(remaining.get(name)||0)-exp;
        if(next)remaining.set(name,next);else remaining.delete(name);
      }
      residual.push((sign<0?'-':'+')+'('+factor(remaining)+')');
    }
    const inner=residual.join('').replace(/^\+/,'');
    if(inner.length>PARSE_BUDGET)return raw;
    const candidate='('+factor(common)+')*('+inner+')';
    // Internal TWJET identifiers are much shorter than user-visible
    // derivatives, so compare display size as well as native storage cost.
    // Permit only a small increase in native bytes when the displayed
    // canonical form is strictly shorter; never permit unbounded growth.
    let visibleRaw=raw,visibleCandidate=candidate;
    try{
      if(typeof this.text==='function'){
        visibleRaw=this.text(raw);visibleCandidate=this.text(candidate);
      }
    }catch{return raw;}
    s.diagnostic='native '+raw.length+'->'+candidate.length+', display '+visibleRaw.length+'->'+visibleCandidate.length;
    if(visibleCandidate.length>=visibleRaw.length-3 ||
       candidate.length>raw.length+64 ||
       candidate.length>raw.length*1.3)return raw;
    try{this._budget051i(candidate,'0.51k factor sharing');}catch{return raw;}
    if(!this._trackInternalDomains051k(ast)){
      s.diagnostic+='; source domain tracking unavailable';
      return raw;
    }
    s.accepted++;s.saved+=visibleRaw.length-visibleCandidate.length;
    return candidate;
  }
  // Opt-in derivative identities, NEVER a replacement for base functions.
  // Only base-function equations f(coords)=expression are supported here.
  // The RHS must be coordinate algebra without other symbolic jets; this
  // prevents recursive definitions and unproved differential constraints.
  _registerDefinitions051k(equations){
    if(!this.geometry)throw Error('Define the metric before registering auxiliary derivative equations.');
    if(!Array.isArray(equations)||!equations.length||equations.length>8||
       !equations.every(x=>this.isEquation(x)))
      throw Error('Use geometry_definitions051k([eqS,eqDD]) with 1–8 equations.');
    const seen=new Set(),rules=new Map();
    for(const eq of equations){
      const id=eq.lhs;
      if(!/^TWJET\d+$/.test(id))throw Error('Auxiliary equation LHS must be f(coordinates).');
      const jet=this.jets.get(id);
      if(!jet||jet.orders.some(Boolean))throw Error('Define a base function, not a derivative.');
      if(seen.has(id))throw Error('Duplicate auxiliary function definition.');
      seen.add(id);
      if(eq.rhs.length>1800||/\bTWJET\d+\b/.test(eq.rhs))
        throw Error('For 0.51k, auxiliary definitions must use coordinate algebra without other function dependencies.');
      const coords=jet.coords;
      if(!coords.every(x=>this.geometry.c.includes(x)))
        throw Error('Auxiliary functions must depend on current metric coordinates.');
      const deriv=(axes)=>{
        let rhs=eq.rhs;
        for(const axis of axes)rhs=this.derivative(rhs,axis);
        if(rhs.length>1600)throw Error('Auxiliary derivative complexity limit exceeded.');
        return rhs;
      };
      for(let i=0;i<coords.length;i++){
        const orders=coords.map((_,j)=>i===j?1:0);
        rules.set(this.jet(jet.name,coords,orders),deriv([coords[i]]));
        for(let j=i;j<coords.length;j++){
          const second=coords.map((_,k)=>(k===i?1:0)+(k===j?1:0));
          rules.set(this.jet(jet.name,coords,second),deriv([coords[i],coords[j]]));
        }
      }
    }
    // The geometry cache contains derivatives computed without these rules.
    this._flush051j();
    cache.delete(this.geometry);
    definitionRules.set(this.geometry,rules);
    // v0.51l: unlike WeakMap entries, these plain entries survive WorksheetSession.export/import.
    // Bind to the exact metric coordinates and components to reject stale definitions.
    this._rules051l=[...rules];
    this._metricSignature051l=this._signature051l();
    return 'Registered '+seen.size+' auxiliary functions with '+rules.size+
      ' first/second derivative rules (definitions remain unexpanded in the metric)';
  }
  _applyDerivativeRules051k(value){
    const rules=this.geometry&&(definitionRules.get(this.geometry)||
      (this._metricSignature051l===this._signature051l() &&
       Array.isArray(this._rules051l) && this._rules051l.length?
        new Map(this._rules051l):null));
    const text=String(value);
    if(!this._mode051k||!rules||text.length>6000||
       !/\bTWJET\d+\b/.test(text))return text;
    const active=new Map();
    for(const id of new Set(text.match(/\bTWJET\d+\b/g)||[]))
      if(rules.has(id))active.set(id,rules.get(id));
    if(!active.size)return text;
    const out=this.substituteMany(text,active);
    if(out.length>8500)throw Error('0.51k auxiliary substitution exceeds bounded expression size.');
    return out;
  }
  _dg051i(a,b,c){
    return this._applyDerivativeRules051k(super._dg051i(a,b,c));
  }
  _diff051i(expression,c){
    return this._applyDerivativeRules051k(super._diff051i(expression,c));
  }
  _sum051i(terms){
    const value=super._sum051i(terms);
    return this._mode051k?this._factorSum051k(value):value;
  }
  _clean051i(expression,stage){
    const result=super._clean051i(expression,stage);
    return this._mode051k?this._factorSum051k(result):result;
  }
  eval(ast){
    if(ast?.kind==='call'&&ast.name==='geometry_mode051k'){
      if(ast.args.length!==1||ast.args[0].kind!=='name'||
        !['on','off'].includes(ast.args[0].value))
        throw Error('Use geometry_mode051k(on) or geometry_mode051k(off).');
      const on=ast.args[0].value==='on';
      if(on!==this._mode051k){
        if(this.geometry){this._flush051j();cache.delete(this.geometry);}
        this._mode051k=on;
      }
      if(on){this._mode051i=true;this._mode051j=true;}
      return 'Bounded factor-sharing 0.51k '+(on?'enabled':'disabled');
    }
    if(ast?.kind==='call'&&ast.name==='geometry_definitions051k'){
      if(ast.args.length!==1)throw Error('Use geometry_definitions051k([eqS,eqDD]).');
      return this._registerDefinitions051k(this.eval(ast.args[0]));
    }
    if(ast?.kind==='call'&&ast.name==='geometry_stats051k'){
      if(ast.args.length)throw Error('Use geometry_stats051k().');
      return this._stats051k();
    }
    if(ast?.kind==='call'&&ast.name==='factorcompact051k'){
      if(ast.args.length!==1)throw Error('Use factorcompact051k(expression).');
      const v=this.eval(ast.args[0]);
      return this.mapValue(v,x=>{
        if(!this.geometry)throw Error('Define a metric first.');
        const before=this._mode051k;this._mode051k=true;
        try{return this._factorSum051k(x);}finally{this._mode051k=before;}
      });
    }
    if(ast?.kind==='call'&&
       ['geometry_mode051j','geometry_mode051i','geometry_clearcache051i',
        'assume','clearassumptions'].includes(ast.name)){
      if(this.geometry)cache.delete(this.geometry);
      if(ast.name==='geometry_mode051j'&&ast.args?.[0]?.value==='off')
        this._mode051k=false;
      if(ast.name==='geometry_mode051i'&&ast.args?.[0]?.value==='off')
        this._mode051k=false;
    }
    return super.eval(ast);
  }
}
root.TensorKernel=FactorGeometry051k;
})(globalThis);
