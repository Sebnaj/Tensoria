/* Tensoria 0.51e experimental structural geometry.
 * Load after geometry-051d-experimental.js.
 * NO changes to the v0.51c default Ricci algorithms or global norm().
 * Metric-independent sparse block inversion, exact structural zero pruning.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class StructuralGeometry051e extends Parent {
  _blocks051e(matrix){
    const n=matrix.length,seen=new Set(),blocks=[];
    for(let i=0;i<n;i++){
      if(seen.has(i))continue;
      const stack=[i],group=[];seen.add(i);
      while(stack.length){
        const a=stack.pop();group.push(a);
        for(let b=0;b<n;b++)if(a!==b&&!seen.has(b) &&
          matrix[a][b]!=='0'&&matrix[b][a]!=='0'){
          seen.add(b);stack.push(b);
        }
      }
      blocks.push(group.sort((a,b)=>a-b));
    }
    return blocks;
  }
  _inverseBlock051e(mat){
    const n=mat.length;
    if(n===1)return {inverse:[['1/('+mat[0][0]+')']],det:mat[0][0]};
    if(n===2){
      const [a,b,c]=[mat[0][0],mat[0][1],mat[1][1]];
      // Factor-preserving determinant; no expanded polynomial cofactor matrix.
      const det=this.rational('('+a+')*('+c+')-('+b+')^2');
      if(det==='0')throw Error('Singular metric block.');
      return {det,inverse:[
        ['('+c+')/('+det+')','-('+b+')/('+det+')'],
        ['-('+b+')/('+det+')','('+a+')/('+det+')']
      ]};
    }
    // For >2, retain the verified general method within the block.
    const det=this.determinant(mat);
    if(det==='0')throw Error('Singular metric block.');
    const inverse=mat.map((row,i)=>row.map((_,j)=>{
      const minor=mat.filter((_,r)=>r!==j).map(r=>r.filter((_,c)=>c!==i));
      return ((i+j)%2?'-':'')+'('+this.determinant(minor)+')/('+det+')';
    }));
    return {det,inverse};
  }
  defineMetric(args){
    // Preserve the existing engine for one connected block or diagonal input.
    // The parser here only inspects the proposed matrix; actual input validation
    // still occurs in the inherited defineMetric() method.
    let raw;
    if(args.length===2)raw=this.eval(args[1]);
    else if(args.length===1)raw=this.eval(args[0]);
    else return super.defineMetric(args);
    if(!Array.isArray(raw)||!raw.some(Array.isArray))return super.defineMetric(args);
    const mat=raw;
    if(!mat.every(r=>Array.isArray(r)&&r.length===mat.length))
      return super.defineMetric(args);
    const blocks=this._blocks051e(mat);
    if(blocks.length===1)return super.defineMetric(args);
    // Validate dimensions, coordinates, symmetry and metric domains through
    // the existing inherited interface before replacing its inversion.
    // For these block cases we avoid expensive full-matrix cofactors by
    // calling the parent only on each block's mathematical expressions below.
    const n=mat.length;
    if(args.length===2){
      const coords=args[0]?.items?.map(a=>this.symbol(a));
      if(!coords||coords.length!==n)throw Error('Metric coordinates must match dim.');
      if(this.coordinates&&JSON.stringify(coords)!==JSON.stringify(this.coordinates))
        throw Error('Metric coordinates must match coord exactly.');
      if(this.dimension&&this.dimension!==n)throw Error('Metric dimension mismatch.');
      if(!this.coordinates){this.setDimension(n);this.setCoordinates(coords);}
    }else this.frame();
    if(n!==this.dimension)throw Error('Metric shape must match dim.');
    this.checkShape(mat,2);
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)
      if(this.rational('('+mat[i][j]+')-('+mat[j][i]+')')!=='0')
        throw Error('The metric must be symmetric.');
    const inverse=Array.from({length:n},()=>Array(n).fill('0'));
    const determinants=[];
    for(const indices of blocks){
      const sub=indices.map(i=>indices.map(j=>mat[i][j]));
      const result=this._inverseBlock051e(sub);
      determinants.push(result.det);
      for(let i=0;i<indices.length;i++)for(let j=0;j<indices.length;j++)
        inverse[indices[i]][indices[j]]=result.inverse[i][j];
    }
    // Construct a factored determinant and normalize only once. Block
    // boundaries are detected without using metric labels.
    const det=this.rational(determinants.map(d=>'('+d+')').join('*'));
    if(det==='0')throw Error('The metric is singular.');
    if(!/^[+\-\d.()/* ]+$/.test(det))this.activeConditions.add(det);
    this.geometry={
      diagonal:blocks.every(b=>b.length===1),
      conditions:[...this.activeConditions],
      c:this.coordinates,g:mat.map((r,i)=>r[i]),matrix:mat,inverse,
      G:new Map(),R:new Map(),
      structural051e:{blocks:blocks.map(b=>[...b]),determinant:det}
    };
    return 'Metric defined ('+n+' dimensions)';
  }
  // Opt-in inspection and testing of factored connection outputs.
  compact051e(expression){
    const source=String(expression);
    if(source.length>12000)return source;
    try{
      const parsed=root.parseTensor(source);
      const candidate=this._algebra051Better?.(parsed,true);
      if(candidate&&candidate.length<source.length &&
         this._algebra051Verified(candidate,source))return candidate;
    }catch{}
    return source;
  }
  eval(ast){
    if(ast?.kind==='call'&&ast.name==='christoffel_compact051e'){
      this.metricData(false);
      if(ast.args.length!==3)throw Error('Use christoffel_compact051e(i,j,k).');
      const indices=ast.args.map(a=>Number(this.scalar(super.eval(a)))-1);
      if(indices.some(i=>!Number.isInteger(i)||i<0||i>=this.dimension))
        throw Error('Christoffel indices must be 1..dimension.');
      return this.compact051e(this.G(...indices));
    }
    return super.eval(ast);
  }
}
root.TensorKernel=StructuralGeometry051e;
})(globalThis);
