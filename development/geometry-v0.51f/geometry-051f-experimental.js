/* Tensoria 0.51f: opt-in factored geometry evaluation.
 * This is an experimental, metric-independent overlay, not the default CAS.
 *
 * Scope: geometry-local structural expression graph, exact additive cancellation,
 * bounded memoization and CAS simplification BEFORE differentiating connections.
 * Crucially this file does not override the global expand-based norm() method.
 * Load after the 0.51e experimental overlay and before session.js.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const stores=new WeakMap();
const MAX_RAW=24000;
const MAX_COMPACT=4000;
const MAX_DERIVATIVE=10000;
function storeFor(geometry){
  let s=stores.get(geometry);
  if(!s){
    s={
      gamma:new Map(),ricci:new Map(),derivatives:new Map(),intern:new Map(),products:new Map(),
      stats:{gamma:0,ricci:0,derivatives:0,derivativeHits:0,
        internHits:0,symbolicAttempts:0,smaller:0,
        originalChars:0,finalChars:0,guards:0}
    };
    stores.set(geometry,s);
  }
  return s;
}
function bounded(s,label){
  if(s.length>MAX_RAW)throw Error('0.51f '+label+
    ' exceeded the '+MAX_RAW+'-character intermediate budget; computation stopped before another symbolic expansion.');
  return s;
}
// Structural expression sharing: no call to the CAS is required for these
// operations, and products are intentionally left in factored form.
class ExpressionGraph051f {
  constructor(state){this.state=state;}
  node(kind,text){
    if(text==='0'||text==='1')return text;
    const key=kind+'\u0000'+text;
    if(this.state.intern.has(key)){this.state.stats.internHits++;return this.state.intern.get(key);}
    if(key.length<MAX_RAW&&this.state.intern.size<2048)this.state.intern.set(key,text);
    return text;
  }
  sum(items){
    // items: [string, integer coefficient]. Literal zero and exact +X-X cancel
    // without expanding X. Terms are scalar expressions (commutative field).
    const sums=new Map();
    for(const [value,weight] of items){
      if(!weight||value==='0')continue;
      const expression=String(value);
      sums.set(expression,(sums.get(expression)||0)+weight);
    }
    // Pull out exact common multiplicative factors without consulting the
    // backend or applying polynomial expansion. This is structural algebra:
    // A*B + A*C -> A*(B+C), with exact component expressions as atoms.
    const nonzero=[...sums].filter(([,weight])=>weight);
    if(nonzero.length>=2 && nonzero.every(([v])=>this.state.products.has(v))){
      const factors=nonzero.map(([v])=>this.state.products.get(v));
      const common=[];
      const remaining=factors.map(a=>[...a]);
      for(const f of factors[0]){
        if(remaining.every(a=>a.includes(f))){
          common.push(f);
          for(const arr of remaining)arr.splice(arr.indexOf(f),1);
        }
      }
      if(common.length){
        const inner=this.sum(nonzero.map(([,weight],i)=>[this.prod(...remaining[i]),weight]));
        return this.prod(...common,inner);
      }
    }
    const pieces=[];
    for(const [value,weight] of sums){
      if(!weight)continue;
      const sign=weight<0?'-':'+',n=Math.abs(weight);
      pieces.push(sign+(n===1?'':'('+n+')*')+'('+value+')');
    }
    if(!pieces.length)return '0';
    // Avoid prefixing '+' to a single term, for compact output.
    const value=pieces.join('').replace(/^\+/,'');
    return this.node('sum',bounded(value,'sum'));
  }
  prod(...args){
    const factors=args.map(String);
    if(factors.includes('0'))return '0';
    const useful=factors.filter(v=>v!=='1');
    if(!useful.length)return '1';
    if(useful.length===1)return useful[0];
    const value=this.node('prod',bounded(useful.map(v=>'('+v+')').join('*'),'product'));
    if(value.length<MAX_RAW && useful.length<16 && this.state.products.size<1024)
      this.state.products.set(value,useful);
    return value;
  }
  half(v){return v==='0'?'0':this.node('half',bounded('('+v+')/2','division'));}
}
class FactoredGeometry051f extends Parent {
  _store051f(){
    if(!this.geometry)throw Error('Define metric before geometric operations.');
    return storeFor(this.geometry);
  }
  _graph051f(){return new ExpressionGraph051f(this._store051f());}
  _compact051f(expression,kind){
    const initial=String(expression);
    if(initial==='0'||initial==='1')return initial;
    const state=this._store051f(),stats=state.stats;
    stats.originalChars+=initial.length;
    bounded(initial,kind);
    let best=initial;
    // The SymEngine "factor" and "simplify" calls operate on the complete
    // compact, unexpanded input. We never call norm() here.
    if(initial.length<=MAX_COMPACT){
      for(const op of ['factor','simplify']){
        stats.symbolicAttempts++;
        try{
          const candidate=this.call(op,best);
          // Use an exact CAS transformation only when it lowers expression size.
          // This cannot introduce cancellation via our own unverified heuristics.
          if(candidate.length<best.length){best=candidate;stats.smaller++;}
        }catch(e){
          // Fail-closed for WASM traps. A memory exception must not be
          // swallowed by an optimization and treated as a valid result.
          if(e instanceof WebAssembly.RuntimeError||/memory access out of bounds|out of memory/i.test(String(e)))throw e;
          // Unsupported factoring may simply leave the expression unchanged.
        }
      }
    }
    // Optional SMALL-expression bridge to the existing exact 0.51b
    // polynomial GCD/rational-cancellation machinery. Verification in 0.51b
    // can itself expand a residual, so it is strictly size-bounded and never
    // the mandatory path for geometry.
    if(initial.length<=400 && root.parseTensor &&
       typeof this._algebra051Better==='function' &&
       typeof this._algebra051Verified==='function' &&
       typeof this.trackDenominators==='function'){
      try{
        const ast=root.parseTensor(initial);
        const candidate=this._algebra051Better(ast,true);
        if(typeof candidate==='string'&&candidate.length<best.length&&
           this._algebra051Verified(candidate,initial)){
          // Preserve original denominator exclusions if factors cancel.
          this.trackDenominators(ast);
          best=candidate;stats.smaller++;
        }
      }catch(e){
        if((typeof WebAssembly!=='undefined' && e instanceof WebAssembly.RuntimeError) ||
          /memory access out of bounds|out of memory/i.test(String(e)))throw e;
      }
    }
    stats.finalChars+=best.length;
    return best;
  }
  _diff051f(expr,coord){
    if(this._zero(expr))return '0';
    const state=this._store051f(),key=coord+'\u0000'+expr;
    if(key.length<MAX_RAW&&state.derivatives.has(key)){
      state.stats.derivativeHits++;return state.derivatives.get(key);
    }
    if(String(expr).length>MAX_DERIVATIVE){
      state.stats.guards++;
      throw Error('0.51f derivative input exceeded '+MAX_DERIVATIVE+' characters.');
    }
    // Preserve the existing jet / arbitrary-function derivative semantics.
    // Ordinary coordinate derivatives need not be expanded: call the backend
    // directly. Jet-containing expressions require Tensoria's chain-rule
    // implementation, which is retained exactly as the fallback.
    const needsJets=/\bTWJET\d+\b/.test(String(expr));
    const derivative=needsJets?this.derivative(expr,coord):
      this.call('differentiate',String(expr),coord);
    const result=this._compact051f(derivative,'derivative');
    state.stats.derivatives++;
    if(key.length<8000&&result.length<8000&&state.derivatives.size<256)
      state.derivatives.set(key,result);
    return result;
  }
  gamma051f(a,b,c){
    if(b>c)[b,c]=[c,b];
    const h=this.geometry,st=this._store051f(),key=[a,b,c].join(',');
    if(st.gamma.has(key))return st.gamma.get(key);
    const graph=new ExpressionGraph051f(st),terms=[];
    for(let d=0;d<this.dimension;d++){
      const gi=h.inverse[a][d];if(this._zero(gi))continue;
      const first=this._diff051f(h.matrix[d][c],h.c[b]);
      const second=this._diff051f(h.matrix[d][b],h.c[c]);
      const third=this._diff051f(h.matrix[b][c],h.c[d]);
      const inner=graph.sum([[first,1],[second,1],[third,-1]]);
      if(inner==='0')continue;
      terms.push([graph.half(graph.prod(gi,inner)),1]);
    }
    const raw=graph.sum(terms);
    const output=this._compact051f(raw,'Christoffel');
    st.gamma.set(key,output);st.stats.gamma++;
    return output;
  }
  ricciFactored051f(a,b){
    if(a>b)[a,b]=[b,a];
    const st=this._store051f(),h=this.geometry,key=a+','+b;
    if(st.ricci.has(key))return st.ricci.get(key);
    const g=new ExpressionGraph051f(st),outer=[];
    for(let c=0;c<this.dimension;c++){
      const local=[];
      local.push([this._diff051f(this.gamma051f(c,a,b),h.c[c]),1]);
      local.push([this._diff051f(this.gamma051f(c,a,c),h.c[b]),-1]);
      for(let d=0;d<this.dimension;d++){
        local.push([g.prod(this.gamma051f(c,c,d),this.gamma051f(d,a,b)),1]);
        local.push([g.prod(this.gamma051f(c,b,d),this.gamma051f(d,a,c)),-1]);
      }
      const chunk=g.sum(local);
      if(chunk!=='0')outer.push([this._compact051f(chunk,'Ricci term'),1]);
    }
    const output=this._compact051f(g.sum(outer),'Ricci');
    st.ricci.set(key,output);st.stats.ricci++;
    return output;
  }
  scalarFactored051f(){
    const st=this._store051f(),h=this.geometry;
    if(st.scalar!==undefined)return st.scalar;
    const graph=new ExpressionGraph051f(st),terms=[];
    for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
      const gi=h.inverse[a][b];if(this._zero(gi))continue;
      const r=this.ricciFactored051f(a,b);if(this._zero(r))continue;
      terms.push([graph.prod(a===b?'1':'2',gi,r),1]);
    }
    return st.scalar=this._compact051f(graph.sum(terms),'Ricci scalar');
  }
  stats051f(){
    const st=this._store051f(),s=st.stats;
    return '0.51f gamma='+s.gamma+
      ', ricci='+s.ricci+', derivatives='+s.derivatives+
      ', derivativeHits='+s.derivativeHits+
      ', internHits='+s.internHits+', simplificationAttempts='+s.symbolicAttempts+
      ', smallerResults='+s.smaller+', initialChars='+s.originalChars+
      ', finalChars='+s.finalChars+', guards='+s.guards;
  }
  eval(ast){
    const name=ast?.kind==='call'?ast.name:null;
    if(['christoffel_factored051f','ricci_factored051f','scalar_factored051f','geometry_stats051f'].includes(name)){
      this.metricData(false);
      if(name==='geometry_stats051f'){
        if(ast.args.length)throw Error('Use geometry_stats051f().');
        return this.stats051f();
      }
      if(name==='scalar_factored051f'){
        if(ast.args.length)throw Error('Use scalar_factored051f().');
        return this.scalarFactored051f();
      }
      const count=name==='christoffel_factored051f'?3:2;
      if(ast.args.length!==count)throw Error(name+' requires '+count+' coordinate indices.');
      const ix=ast.args.map(a=>Number(this.scalar(super.eval(a)))-1);
      if(ix.some(i=>!Number.isInteger(i)||i<0||i>=this.dimension))
        throw Error('Indices must be 1..dimension.');
      return count===3?this.gamma051f(...ix):this.ricciFactored051f(...ix);
    }
    return super.eval(ast);
  }
}
root.TensorKernel=FactoredGeometry051f;
})(globalThis);
