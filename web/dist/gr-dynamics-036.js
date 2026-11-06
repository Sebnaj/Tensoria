/* Tensoria v0.36: geometric dynamics and Killing diagnostics in components.
 * Conventions: (-,+,+,+) when supplied by metric; R^a_bcd inherited.
 * All vector arguments are contravariant coordinate component lists.
 * No ODE integrator and no claims of exhaustive Killing field discovery.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const commands=new Set(['geodesics','liederivative','killingequations','checkkilling','paralleltransport','geodesicdeviation','covariantlaplacian']);
class GRDynamics036 extends Parent {
  vectorArg(ast, label){
    const v=this.eval(ast);this.metricData(false);
    if(!Array.isArray(v)||v.length!==this.dimension||v.some(x=>Array.isArray(x)||this.indexed(x)||typeof x!=='string'))
      throw Error(label+' requires a contravariant vector component list of length '+this.dimension+', e.g. [1,0].');
    return v.map(x=>this.scalar(x));
  }
  vectorLabel(a){return a.join(',');}
  lieScalar(X,f){return this.rational(this.coordinates.map((c,i)=>'('+X[i]+')*('+this.derivative(f,c)+')').join('+')||'0');}
  lieTensor(X,value){
    const n=this.dimension;
    if(!this.indexed(value))return this.lieScalar(X,this.scalar(value));
    const slots=value.slots,rank=slots.length;
    if(rank<1||rank>3||slots.some(s=>s.fixed!==undefined))throw Error('liederivative supports tensors with 1–3 unfixed free indices.');
    if(n**rank>256)throw Error('Lie derivative exceeds 256 tensor components.');
    const dX=X.map((x,c)=>this.coordinates.map(coord=>this.derivative(x,coord)));
    const data=this.build(rank,indices=>{
      const base=this.at(value.data,indices),terms=['0'];
      for(let c=0;c<n;c++)terms.push('+('+X[c]+')*('+this.derivative(base,this.coordinates[c])+')');
      for(let slot=0;slot<rank;slot++)for(let c=0;c<n;c++){
        const ix=[...indices];ix[slot]=c;
        if(slots[slot].up)terms.push('-('+this.at(value.data,ix)+')*('+dX[indices[slot]][c]+')');
        else terms.push('+('+this.at(value.data,ix)+')*('+dX[c][indices[slot]]+')');
      }
      return this.rational(terms.join('')||'0');
    });
    return {kind:'indexed',slots,data};
  }
  killingMatrix(X){
    this.metricData(false);
    const g=this.geometry.matrix,n=this.dimension;
    const dX=X.map(x=>this.coordinates.map(c=>this.derivative(x,c)));
    return this.build(2,([a,b])=>this.rational(
      this.coordinates.map((c,i)=>'('+X[i]+')*('+this.derivative(g[a][b],c)+')').join('+')+
      g.map((row,i)=>'+('+g[i][b]+')*('+dX[i][a]+')+('+g[a][i]+')*('+dX[i][b]+')').join('')
    ));
  }
  geodesicEquations(){
    this.metricData(false);
    const n=this.dimension,velocities=this.coordinates.map(c=>'v_'+c),accelerations=this.coordinates.map(c=>'acc_'+c);
    if(this.coordinates.some(c=>c.length>40))throw Error('Coordinate label is too long for geodesic notation.');
    return this.build(1,([a])=>{
      const terms=[accelerations[a]];
      for(let b=0;b<n;b++)for(let c=b;c<n;c++){
        const gamma=this.G(a,b,c);if(gamma==='0')continue;
        terms.push('+('+(b===c?'1':'2')+')*('+gamma+')*('+velocities[b]+')*('+velocities[c]+')');
      }
      return this.equation(this.rational(terms.join('')),'0');
    });
  }
  transport(U,V){
    this.metricData(false);const n=this.dimension;
    return this.build(1,([a])=>{
      const terms=['0'];
      for(let b=0;b<n;b++){
        terms.push('+('+U[b]+')*('+this.derivative(V[a],this.coordinates[b])+')');
        for(let c=0;c<n;c++){
          const gamma=this.G(a,b,c);
          if(gamma!=='0')terms.push('+('+gamma+')*('+U[b]+')*('+V[c]+')');
        }
      }
      return this.rational(terms.join('')||'0');
    });
  }
  deviation(U,xi){
    this.metricData(false);const n=this.dimension;
    if(n>4)throw Error('Geodesic deviation is limited to 4 dimensions.');
    return this.build(1,([a])=>{
      const terms=[];
      for(let b=0;b<n;b++)for(let c=0;c<n;c++)for(let d=0;d<n;d++){
        const R=this.riemann(a,b,c,d);
        if(R==='0'||U[b]==='0'||xi[c]==='0'||U[d]==='0')continue;
        terms.push('('+R+')*('+U[b]+')*('+xi[c]+')*('+U[d]+')');
      }
      return this.rational(terms.join('+')||'0');
    });
  }
  covariantLaplacian(value){
    this.metricData(false);
    if(!this.indexed(value))return this.dalembertianScalar(this.scalar(value));
    const slots=value.slots,rank=slots.length,n=this.dimension;
    if(rank<1||rank>2||slots.some(s=>s.fixed!==undefined))throw Error('covariantlaplacian supports rank 1–2 tensors with unfixed indices, or scalar expressions.');
    const up=slots.map(s=>s.up);
    // g^{ab} nabla_a(nabla_b T). The derivative slots are appended last.
    const first=this.covariant(value.data,up);
    const second=this.covariant(first,[...up,false]);
    const data=this.build(rank,ix=>{
      const terms=[];
      for(let a=0;a<n;a++)for(let b=0;b<n;b++){
        const inverse=this.geometry.inverse[a][b];
        if(inverse==='0')continue;
        terms.push('('+inverse+')*('+this.at(second,[...ix,b,a])+')');
      }
      return this.rational(terms.join('+')||'0');
    });
    return {kind:'indexed',slots,data};
  }
  eval(ast){
    if(ast.kind==='call'&&commands.has(ast.name)){
      const name=ast.name,args=ast.args;
      this.metricData(false);
      if(name==='covariantlaplacian'){
        if(args.length!==1)throw Error('Use covariantlaplacian(T{^a _b}) or covariantlaplacian(scalar).');
        return this.covariantLaplacian(this.eval(args[0]));
      }
      if(name==='geodesics'){
        if(args.length)throw Error('Use geodesics() without arguments. Symbols v_coordinate and acc_coordinate denote derivatives with respect to an affine parameter.');
        return this.geodesicEquations();
      }
      if(name==='liederivative'){
        if(args.length!==2)throw Error('Use liederivative([X1,...,Xn], T{_a _b}) or liederivative([X1,...,Xn],scalar).');
        return this.lieTensor(this.vectorArg(args[0],'liederivative'),this.eval(args[1]));
      }
      if(name==='killingequations'||name==='checkkilling'){
        if(args.length!==1)throw Error('Use '+name+'([X1,...,Xn]) for contravariant coordinate components.');
        const X=this.vectorArg(args[0],name),matrix=this.killingMatrix(X);
        if(name==='killingequations')return matrix;
        for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
          if(matrix[a][b]!=='0')throw Error('Killing condition not verified at ('+(a+1)+','+(b+1)+'): '+matrix[a][b]+'.');
        }
        return 'Killing equation verified: Lie_X(g) = 0 ('+(this.dimension*(this.dimension+1)/2)+' independent components).';
      }
      if(name==='paralleltransport'||name==='geodesicdeviation'){
        if(args.length!==2)throw Error('Use '+name+'([U1,...,Un],[V1,...,Vn]).');
        const U=this.vectorArg(args[0],name),V=this.vectorArg(args[1],name);
        return name==='paralleltransport'?this.transport(U,V):this.deviation(U,V);
      }
    }
    return super.eval(ast);
  }
  run(source){
    const clean=source.replace(/#[^\n]*/g,'');
    if(/\b(?:geodesics|liederivative|killingequations|checkkilling|paralleltransport|geodesicdeviation|covariantlaplacian)\s*(?:\{[^}]*\})?\s*:=/.test(clean))throw Error('This geometric operator name is reserved.');
    return super.run(source);
  }
}
root.TensorKernel=GRDynamics036;
})(globalThis);
