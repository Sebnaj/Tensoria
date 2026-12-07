/* Tensoria 0.51c development: metric-independent, sparse lazy curvature.
 * All zero checks are exact; no named metric is special-cased.
 * Keeps existing Riemann convention and conservative domain restrictions.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
// Geometry caches are deliberately external to worksheet snapshots. Importing
// a .tw file reconstructs them lazily; editing a metric creates a new key.
const geometryCaches=new WeakMap();
class SparseGeometry051c extends Parent {
  _gcache(){const h=this.geometry;if(!h)throw Error('Define a metric first');let c=geometryCaches.get(h);if(!c){c={derivatives:new Map(),derivativeChars:0,lowR:new Map(),stats:{derivatives:0,christoffel:0,ricci:0,riemann:0,skipped:0}};geometryCaches.set(h,c);}return c;}
  _zero(x){return x==='0'||x==='0.0'||x==='(0)'||x==='-0';}
  _diffGeom(expr,coord){
    if(this._zero(expr))return '0';
    const store=this._gcache(),key=coord+'\u0000'+expr;
    if(key.length<20000&&store.derivatives.has(key))return store.derivatives.get(key);
    const value=this.derivative(expr,coord);store.stats.derivatives++;
    if(key.length<12000&&value.length<12000&&store.derivatives.size<512&&store.derivativeChars+key.length+value.length<240000){store.derivatives.set(key,value);store.derivativeChars+=key.length+value.length;}
    return value;
  }
  _addTerm(terms,expression,sign=1){if(!this._zero(expression))terms.push(sign<0?'-('+expression+')':'('+expression+')');else this._gcache().stats.skipped++;}
  _prod(...factors){if(factors.some(x=>this._zero(x)))return '0';return factors.map(x=>'('+x+')').join('*');}
  G(a,b,c){
    if(b>c)[b,c]=[c,b];const h=this.geometry,key=[a,b,c].join(',');if(h.G.has(key))return h.G.get(key);
    const terms=[];
    for(let d=0;d<this.dimension;d++){
      const gi=h.inverse[a][d];if(this._zero(gi)){this._gcache().stats.skipped++;continue;}
      const first=this._diffGeom(h.matrix[d][c],h.c[b]);
      const second=this._diffGeom(h.matrix[d][b],h.c[c]);
      const third=this._diffGeom(h.matrix[b][c],h.c[d]);
      if(this._zero(first)&&this._zero(second)&&this._zero(third))continue;
      const inner=[first,second].filter(x=>!this._zero(x)).map(x=>'('+x+')');
      if(!this._zero(third))inner.push('-('+third+')');
      terms.push('('+gi+')*('+inner.join('+')+')/2');
    }
    const value=terms.length?this.rational(terms.join('+')):'0';
    h.G.set(key,value);this._gcache().stats.christoffel++;return value;
  }
  R(a,b){
    if(a>b)[a,b]=[b,a];const h=this.geometry,key=[a,b].join(',');if(h.R.has(key))return h.R.get(key);
    const terms=[];
    for(let c=0;c<this.dimension;c++){
      const gac=this.G(c,a,b),gacc=this.G(c,a,c);
      this._addTerm(terms,this._diffGeom(gac,h.c[c]));
      this._addTerm(terms,this._diffGeom(gacc,h.c[b]),-1);
      for(let d=0;d<this.dimension;d++){
        this._addTerm(terms,this._prod(this.G(c,c,d),this.G(d,a,b)));
        this._addTerm(terms,this._prod(this.G(c,b,d),this.G(d,a,c)),-1);
      }
    }
    const v=terms.length?this.rational(terms.join('+')):'0';h.R.set(key,v);this._gcache().stats.ricci++;return v;
  }
  curvature(){
    const h=this.geometry;if(h.S!==undefined)return h.S;
    const terms=[];
    for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
      const gi=h.inverse[a][b];if(this._zero(gi))continue;
      const r=this.R(a,b);if(this._zero(r))continue;
      terms.push(this._prod(gi,r,a===b?'1':'2'));
    }
    return h.S=terms.length?this.rational(terms.join('+')):'0';
  }
  riemann(a,b,c,d){
    if(c===d)return '0';if(c>d){const v=this.riemann(a,b,d,c);return this._zero(v)?'0':this.norm('-('+v+')');}
    const h=this.geometry;h.RiemannCache??=new Map();const key=[a,b,c,d].join(',');if(h.RiemannCache.has(key))return h.RiemannCache.get(key);
    const terms=[];
    this._addTerm(terms,this._diffGeom(this.G(a,d,b),h.c[c]));
    this._addTerm(terms,this._diffGeom(this.G(a,c,b),h.c[d]),-1);
    for(let e=0;e<this.dimension;e++){
      this._addTerm(terms,this._prod(this.G(a,c,e),this.G(e,d,b)));
      this._addTerm(terms,this._prod(this.G(a,d,e),this.G(e,c,b)),-1);
    }
    const value=terms.length?this.rational(terms.join('+')):'0';h.RiemannCache.set(key,value);this._gcache().stats.riemann++;return value;
  }
  // R_abcd has the usual antisymmetries and pair exchange; lower the first
  // index only when a pair component is explicitly requested.
  _lowerR(a,b,c,d){
    if(a===b||c===d)return '0';let negative=false;
    if(a>b){[a,b]=[b,a];negative=!negative;}
    if(c>d){[c,d]=[d,c];negative=!negative;}
    if(a>c||(a===c&&b>d)){[a,b,c,d]=[c,d,a,b];}
    const h=this.geometry,store=this._gcache(),key=[a,b,c,d].join(',');let v=store.lowR.get(key);
    if(v===undefined){const terms=[];for(let e=0;e<this.dimension;e++){
      const g=h.matrix[a][e];if(this._zero(g))continue;
      const up=this.riemann(e,b,c,d);if(this._zero(up))continue;
      terms.push(this._prod(g,up));
    }v=terms.length?this.rational(terms.join('+')):'0';if(String(v).length<30000)store.lowR.set(key,v);}
    return negative&&!this._zero(v)?this.norm('-('+v+')'):v;
  }
  // Purely general post-processing: combine additive rational terms with an
  // identical denominator before asking the existing bounded polynomial GCD
  // engine to simplify the combined fraction. Verify before accepting.
  _compactCommonDenominator(expression){
    if(typeof expression!=='string'||expression.length>5000||!expression.includes('/'))return expression;
    try{
      const parse=root.parseTensor,ast=parse(expression),terms=[];
      const split=(a,sgn=1)=>{
        if(a.kind==='binary'&&(a.op==='+'||a.op==='-')){split(a.a,sgn);split(a.b,a.op==='-'?-sgn:sgn);}
        else if(a.kind==='unary'&&a.op==='-')split(a.a,-sgn);
        else terms.push({a,sgn});
      };
      split(ast);
      if(terms.length<2||terms.length>24)return expression;
      let denom=null;const numer=[];
      for(const {a,sgn} of terms){
        if(a.kind!=='binary'||a.op!=='/')return expression;
        const key=this.astString(a.b);
        if(denom===null)denom=key;
        else if(denom!==key)return expression;
        numer.push((sgn<0?'-':'+')+'('+this.astString(a.a)+')');
      }
      const single='('+numer.join('')+')/('+denom+')';
      if(single.length>6000)return expression;
      const candidate=this._algebra051Better?.(parse(single),true);
      if(!candidate||candidate.length>=expression.length-8||!this._algebra051Verified(candidate,expression))return expression;
      // The original expression may have exclusions lost by cancellation.
      // Track those before returning a different rational representation.
      this.trackDenominators(ast);
      return candidate;
    }catch{return expression;}
  }
  kretschmannSparse(){
    const h=this.geometry;this.metricData(false);
    if(h.K051c!==undefined)return h.K051c;
    const n=this.dimension,pairs=[];
    for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)pairs.push([a,b]);
    const N=pairs.length, wedge=Array.from({length:N},()=>Array(N).fill('0'));
    for(let i=0;i<N;i++)for(let j=i;j<N;j++){
      const [a,b]=pairs[i],[c,d]=pairs[j];const x=h.inverse[a][c],y=h.inverse[b][d],u=h.inverse[a][d],v=h.inverse[b][c];
      const direct=this._prod(x,y),cross=this._prod(u,v);
      const z=this._zero(cross)?direct:this._zero(direct)?'-('+cross+')':this.rational('('+direct+')-('+cross+')');
      wedge[i][j]=wedge[j][i]=z;
    }
    const tensor=Array.from({length:N},()=>Array(N).fill('0'));
    for(let i=0;i<N;i++)for(let j=i;j<N;j++)tensor[i][j]=tensor[j][i]=this._lowerR(...pairs[i],...pairs[j]);
    // Pair contraction K=4 R_{AB} G^{AC} G^{BD} R_{CD}.
    // Fold symmetric terms early and don't allocate dense rank-eight arrays.
    const terms=[];
    for(let i=0;i<N;i++)for(let j=i;j<N;j++){
      const r=tensor[i][j];if(this._zero(r))continue;
      const inner=[];
      for(let p=0;p<N;p++)for(let q=0;q<N;q++){
        const c=wedge[i][p],d=wedge[j][q],v=tensor[p][q];
        if(this._zero(c)||this._zero(d)||this._zero(v))continue;
        inner.push(this._prod(c,d,v));
      }
      if(!inner.length)continue;
      const other=this.rational(inner.join('+'));
      if(this._zero(other))continue;
      terms.push(this._prod(r,other,i===j?'4':'8'));
    }
    const baseline=terms.length?this.rational(terms.join('+')):'0';
    return h.K051c=this._compactCommonDenominator(baseline);
  }
  eval(ast){
    if(ast?.kind==='call'&&ast.name==='kretschmann'){
      if(ast.args.length)throw Error('Use kretschmann().');
      return this.kretschmannSparse();
    }
    return super.eval(ast);
  }
}
root.TensorKernel=SparseGeometry051c;
})(globalThis);
