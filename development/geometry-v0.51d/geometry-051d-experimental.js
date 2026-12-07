/* Experimental Tensoria v0.51d: alternate determinant/trace Ricci backend.
 * Opt-in only. No changes to 0.51c's default curvature calculations.
 * This backend is metric-independent, has no Kerr-specific substitutions,
 * and preserves the original metric's domain restrictions.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class TraceRicci051d extends Parent {
  _trace051d(mu){
    const h=this.geometry;
    if(!h)throw Error('Define a metric first.');
    h.trace051d??=new Map();
    if(h.trace051d.has(mu))return h.trace051d.get(mu);
    const terms=[],x=h.c[mu];
    // T_mu = 1/2 g^{ab} (partial_mu g_ab).
    // Sum only symmetric unique matrix entries and known nonzeros.
    for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
      const inv=h.inverse[a][b];
      if(this._zero(inv))continue;
      const derivative=this._diffGeom(h.matrix[a][b],x);
      if(this._zero(derivative))continue;
      terms.push(this._prod(inv,derivative,a===b?'1/2':'1'));
    }
    const value=terms.length?this.rational(terms.join('+')):'0';
    h.trace051d.set(mu,value);
    return value;
  }
  ricciTrace051d(a,b){
    if(a>b)[a,b]=[b,a];
    const h=this.geometry;
    if(!h)throw Error('Define a metric first.');
    h.ricciTrace051d??=new Map();
    const key=a+','+b;
    if(h.ricciTrace051d.has(key))return h.ricciTrace051d.get(key);
    const terms=[];
    // Ricci_ab = partial_c Gamma^c_ab - partial_b T_a
    //          + Gamma^c_ab T_c - Gamma^c_bd Gamma^d_ac.
    const Ta=this._trace051d(a);
    this._addTerm(terms,this._diffGeom(Ta,h.c[b]),-1);
    for(let c=0;c<this.dimension;c++){
      const gamma=this.G(c,a,b);
      this._addTerm(terms,this._diffGeom(gamma,h.c[c]));
      this._addTerm(terms,this._prod(gamma,this._trace051d(c)));
      for(let d=0;d<this.dimension;d++)
        this._addTerm(terms,this._prod(this.G(c,b,d),this.G(d,a,c)),-1);
    }
    const value=terms.length?this.rational(terms.join('+')):'0';
    h.ricciTrace051d.set(key,value);
    return value;
  }
  scalarTrace051d(){
    const h=this.geometry;
    if(!h)throw Error('Define a metric first.');
    if(h.scalarTrace051d!==undefined)return h.scalarTrace051d;
    const terms=[];
    for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
      const inv=h.inverse[a][b];
      if(this._zero(inv))continue;
      const ricci=this.ricciTrace051d(a,b);
      if(this._zero(ricci))continue;
      terms.push(this._prod(inv,ricci,a===b?'1':'2'));
    }
    return h.scalarTrace051d=terms.length?this.rational(terms.join('+')):'0';
  }
  eval(ast){
    if(ast?.kind==='call'&&['ricci_trace051d','scalar_trace051d'].includes(ast.name)){
      this.metricData(false);
      if(ast.name==='scalar_trace051d'){
        if(ast.args.length)throw Error('Use scalar_trace051d().');
        return this.scalarTrace051d();
      }
      if(ast.args.length!==2)throw Error('Use ricci_trace051d(i,j), 1-based coordinate indices.');
      const ij=ast.args.map(arg=>Number(this.scalar(super.eval(arg)))-1);
      if(ij.some(i=>!Number.isInteger(i)||i<0||i>=this.dimension))throw Error('Ricci indices must be 1..dimension.');
      return this.ricciTrace051d(ij[0],ij[1]);
    }
    return super.eval(ast);
  }
}
root.TensorKernel=TraceRicci051d;
})(globalThis);
