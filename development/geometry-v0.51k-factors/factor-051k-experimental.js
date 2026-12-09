/* Tensoria 0.51k EXPERIMENTAL — general Laurent-monomial factor sharing.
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
const cache=new WeakMap();
class FactorGeometry051k extends Parent{
  constructor(...args){super(...args);this._mode051k=false;}
  reset(){super.reset();this._mode051k=false;}
  _stats051k(){
    const s=cache.get(this.geometry)||{attempts:0,accepted:0,saved:0};
    return '0.51k enabled='+this._mode051k+', attempts='+s.attempts+
      ', factorizations='+s.accepted+', savedChars='+s.saved+
      '; '+this._stats051j();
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
    if(candidate.length>=raw.length-3)return raw;
    // Parsing guards on original source ensure removed poles are tracked.
    if(typeof this.trackDenominators!=='function')return raw;
    try{this.trackDenominators(ast);}catch{return raw;}
    try{this._budget051i(candidate,'0.51k factor sharing');}catch{return raw;}
    s.accepted++;s.saved+=raw.length-candidate.length;
    return candidate;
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
