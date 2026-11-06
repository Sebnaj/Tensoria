/* Component-wise Levi-Civita geometry audits. No new tensor conventions or CAS axioms.
   These tests check symbolic zero residuals; inability to simplify to zero is
   reported as a failure to verify, not evidence of a mathematical counterexample. */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class GeometryAuditKernel extends Parent {
  auditMetricCompatibility(){
    this.metricData(false);
    const h=this.geometry,n=this.dimension,failures=[];
    for(let a=0;a<n;a++)for(let b=a;b<n;b++)for(let c=0;c<n;c++){
      if(failures.length)break;
      const terms=['('+this.derivative(h.matrix[a][b],h.c[c])+')'];
      for(let d=0;d<n;d++){
        terms.push('-('+this.G(d,a,c)+')*('+h.matrix[d][b]+')');
        terms.push('-('+this.G(d,b,c)+')*('+h.matrix[a][d]+')');
      }
      const residual=this.rational(terms.join(''));
      if(residual!=='0')failures.push({ix:[a,b,c].map(x=>x+1),residual});
    }
    if(failures.length){const f=failures[0];throw Error('Metric compatibility could not be verified at (a,b,c)=('+f.ix+'): residual '+f.residual+'.');}
    return 'Metric compatibility verified: covariant derivative of g is zero ('+(n*n*(n+1)/2)+' independent component positions).';
  }
  auditRicciSymmetry(){
    this.metricData(false);
    const n=this.dimension;
    for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){
      const residual=this.rational('('+this.R(a,b)+')-('+this.R(b,a)+')');
      if(residual!=='0')throw Error('Ricci symmetry could not be verified at ('+(a+1)+','+(b+1)+'): residual '+residual+'.');
    }
    return 'Ricci tensor symmetry verified ('+(n*(n-1)/2)+' independent component pairs).';
  }
  eval(ast){
    if(ast.kind==='call'&&['checkmetriccompatibility','checkriccisymmetry','checkgeometry'].includes(ast.name)){
      if(ast.args.length)throw Error('Use '+ast.name+'() without arguments.');
      if(ast.name==='checkmetriccompatibility')return this.auditMetricCompatibility();
      if(ast.name==='checkriccisymmetry')return this.auditRicciSymmetry();
      const metric=this.auditMetricCompatibility(),ricci=this.auditRicciSymmetry();
      // Deliberately exclude 4D Bianchi verification here: explicit checks already
      // exist and a combined diagnostic should remain responsive.
      return 'Basic Levi-Civita geometry audit passed: '+metric+' '+ricci+' Use checkbianchi() and checkbianchi2() separately.';
    }
    return super.eval(ast);
  }
  run(source){
    const clean=source.replace(/#[^\n]*/g,'');
    if(/\b(?:checkmetriccompatibility|checkriccisymmetry|checkgeometry)\s*(?:\{[^}]*\})?\s*:=/.test(clean))throw Error('Geometry audit command names are reserved.');
    return super.run(source);
  }
}
root.TensorKernel=GeometryAuditKernel;
})(globalThis);
