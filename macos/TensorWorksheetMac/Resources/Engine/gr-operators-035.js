/* Tensoria v0.35: conservative component-wise GR operators.
 * Curvature and Bianchi definitions are inherited; no duplicate conventions.
 * Scalar curvature invariants are intentionally bounded to 4 dimensions.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const builtins=new Set(root.DefaultMetrics.map(x=>x.name.toLowerCase()));
const keyName=a=>a?.kind==='name'&&/^[A-Za-z][A-Za-z0-9_]*$/.test(a.value)?a.value:null;
class GROperators035 extends Parent {
  metricPresetFromActive(name){
    this.metricData(false);
    if(!this.coordinates||!this.geometry?.matrix)throw Error('Define an active metric first.');
    const h=this.geometry,n=this.dimension;
    const dependencies=[...this.dependencies.entries()].map(([name,args])=>({name,args:[...args]}));
    const p={name,label:name,coordinates:[...this.coordinates],metric:'['+h.matrix.map(row=>'['+row.map(v=>this.text(v)).join(',')+']').join(',')+']',dependencies};
    if(p.metric.length>12000)throw Error('Metric definition is too large to save (12000 characters).');
    if(n<2||n>4)throw Error('Metric library supports 2–4 dimensions.');
    return root.validateMetricPreset(p);
  }
  saveMetric(a){
    if(a.args.length!==1||!keyName(a.args[0]))throw Error('Use savemetric(name) with one unassigned metric name.');
    const name=a.args[0].value,fold=name.toLowerCase();
    if(builtins.has(fold)||[...this.metricPresets.keys()].some(k=>k.toLowerCase()===fold))throw Error('Metric "'+name+'" already exists. Nothing was overwritten.');
    if(this.metricPresets.size>=105)throw Error('Metric catalog is full (100 custom metrics).');
    const preset=this.metricPresetFromActive(name);
    // Record only after complete validation; the macOS client persists atomically
    // after this cell succeeds, never as part of a failed evaluation.
    this.metricPresets.set(name,preset);
    return 'Metric '+name+' registered. Available with loadmetric('+name+') in new worksheets.';
  }
  ricciSquared(){
    this.metricData(false);
    const n=this.dimension,h=this.geometry,terms=[];
    for(let a=0;a<n;a++)for(let b=0;b<n;b++)for(let c=0;c<n;c++)for(let d=0;d<n;d++){
      if(h.inverse[a][c]==='0'||h.inverse[b][d]==='0')continue;
      terms.push('('+h.inverse[a][c]+')*('+h.inverse[b][d]+')*('+this.R(a,b)+')*('+this.R(c,d)+')');
    }
    return this.rational(terms.join('+')||'0');
  }
  weylSquared(){
    this.metricData(false);
    // C_abcd C^abcd = R_abcd R^abcd - 4 Ricci^2/(n-2)
    //                  + 2 R^2/((n-1)(n-2)) for n>2.
    // In 3D the Weyl tensor vanishes identically by the algebraic decomposition.
    const n=this.dimension;
    if(n===2)throw Error('Weyl tensor is not implemented in 2D (the usual decomposition has n-2 in the denominator).');
    if(n===3)return '0';
    if(n!==4)throw Error('weylsquared supports dimensions 2, 3 and 4.');
    // Reuse existing contractive curvature implementation; do not allocate a
    // full rank-8 intermediate tensor.
    const k=this.eval(root.parseTensor('kretschmann()'));
    const r2=this.ricciSquared(),R=this.curvature();
    return this.rational('('+k+')-2*('+r2+')+('+R+')^2/3');
  }
  dalembertianScalar(expr){
    this.metricData(false);
    const h=this.geometry,n=this.dimension,terms=[];
    // g^ab (partial_a partial_b f - Gamma^c_ab partial_c f).
    const d1=this.coordinates.map(c=>this.derivative(expr,c));
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      if(h.inverse[a][b]==='0')continue;
      const inner=['('+this.derivative(d1[b],this.coordinates[a])+')'];
      for(let c=0;c<n;c++)inner.push('-('+this.G(c,a,b)+')*('+d1[c]+')');
      terms.push('('+h.inverse[a][b]+')*('+inner.join('')+')');
    }
    return this.rational(terms.join('+')||'0');
  }
  divergenceTensor(value){
    this.metricData(false);
    if(!this.indexed(value)||value.slots.length<1||value.slots.length>3||
       !value.slots[0].up||value.slots.some(s=>s.fixed!==undefined))
      throw Error('divergence expects rank 1–3 with the first index contravariant, e.g. divergence(T{^a _b}).');
    const slots=value.slots.slice(1),n=this.dimension,up=value.slots.map(s=>s.up);
    const cov=this.covariant(value.data,up);
    const data=this.build(slots.length,ix=>{
      const terms=[];
      for(let a=0;a<n;a++)terms.push('('+this.at(cov,[a,...ix,a])+')');
      return this.rational(terms.join('+')||'0');
    });
    return slots.length?{kind:'indexed',slots,data}:data;
  }
  eval(ast){
    if(ast.kind==='call'){
      const n=ast.name;
      if(n==='savemetric')return this.saveMetric(ast);
      if(n==='listmetrics'){
        if(ast.args.length)throw Error('Use listmetrics().');
        return [...this.metricPresets.keys()].sort((a,b)=>a.localeCompare(b)).join(', ');
      }
      if(n==='riccisquared'||n==='weylsquared'){
        if(ast.args.length)throw Error('Use '+n+'() without arguments.');
        return n==='riccisquared'?this.ricciSquared():this.weylSquared();
      }
      if(n==='dalembertian'||n==='laplacian'){
        if(ast.args.length!==1)throw Error('Use '+n+'(scalar).');
        const scalar=this.scalar(this.eval(ast.args[0]));
        return this.dalembertianScalar(scalar);
      }
      if(n==='divergence'){
        if(ast.args.length!==1)throw Error('Use divergence(V{^a}) for a vector with one free upper index.');
        return this.divergenceTensor(this.eval(ast.args[0]));
      }
      if(n==='checkcontractedbianchi'){
        if(ast.args.length)throw Error('Use checkcontractedbianchi().');
        this.metricData(false);
        const n=this.dimension,g=this.geometry,failures=[];
        // nabla_a G^a_b = 0, using the symmetric covariant Einstein tensor.
        const E=(a,b)=>this.rational('('+this.R(a,b)+')-('+g.matrix[a][b]+')*('+this.curvature()+')/2');
        for(let b=0;b<n;b++){
          const terms=[];
          for(let a=0;a<n;a++)for(let c=0;c<n;c++){
            if(g.inverse[a][c]==='0')continue;
            const inner=['('+this.derivative(E(c,b),g.c[a])+')'];
            for(let d=0;d<n;d++){
              inner.push('-('+this.G(d,c,a)+')*('+E(d,b)+')');
              inner.push('-('+this.G(d,b,a)+')*('+E(c,d)+')');
            }
            terms.push('('+g.inverse[a][c]+')*('+inner.join('')+')');
          }
          const residual=this.rational(terms.join('+')||'0');
          if(residual!=='0')failures.push({b:b+1,residual});
          if(failures.length)break;
        }
        if(failures.length)throw Error('Contracted Bianchi not verified at b='+failures[0].b+': '+failures[0].residual);
        return 'Contracted Bianchi identity verified: ∇_a G^a_b = 0 ('+n+' components).';
      }
    }
    return super.eval(ast);
  }
  run(source){
    const clean=source.replace(/#[^\n]*/g,'');
    if(/\b(?:savemetric|listmetrics|riccisquared|weylsquared|dalembertian|laplacian|divergence|checkcontractedbianchi)\s*(?:\{[^}]*\})?\s*:=/.test(clean))
      throw Error('This GR operator name is reserved.');
    return super.run(source);
  }
}
root.TensorKernel=GROperators035;
})(globalThis);
