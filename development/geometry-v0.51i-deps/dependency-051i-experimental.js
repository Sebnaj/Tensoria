/* Tensoria 0.51i experimental: dependency-driven COORDINATE curvature.
 * Opt-in via geometry_mode051i(on) before production integration.
 *
 * All ordinary commands G(), R(), riemann(), RicciScalar(), scalar(),
 * and kretschmann() continue to work; the first four route through a
 * shared metric-scoped dependency/cache manager when 0.51i is enabled.
 * Kretschmann inherits the sparse 0.51c wedge contraction and obtains
 * its Riemann components through the shared riemann() entry point.
 *
 * No Kerr-specific formulas, no GitHub Actions, no changes to 0.50/0.51c.
 * Load AFTER Cartan 0.51h experimental overlay and BEFORE session.js.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const STATES=new WeakMap();
const MAX_STAGE=18000,MAX_ITEM=9000,MAX_CACHE_CHARS=320000,MAX_ENTRIES=700;
const DEPS=Object.freeze({
 metric:[],
 inverse:['metric'],
 dg:['metric'],
 gammaLower:['dg'],
 christoffel:['gammaLower','inverse'],
 trace:['metric','inverse','dg'],
 ricci:['christoffel','trace','dg'],
 riemann:['christoffel','dg'],
 ricciScalar:['ricci','inverse'],
 kretschmann:['riemann','inverse','metric']
});
const ZERO=x=>x==='0'||x==='(0)'||x==='0.0'||x==='-0';
function state(h){
 let s=STATES.get(h);
 if(!s){
  s={memo:new Map(),pending:new Set(),chars:0,
   stats:{hit:0,miss:0,evictions:0,computed:0,skipped:0,
    derivativeHits:0,derivatives:0,casCalls:0,
    maximumStage:0,firstKind:0,riemannReuse:0,
    ricciDirect:0,ricciTrace:0,ricciFromRiemann:0}};
  STATES.set(h,s);
 }
 return s;
}
class DependencyGeometry051i extends Parent {
 constructor(...args){super(...args);this._mode051i=false;}
 _state051i(){
  if(!this.geometry)throw Error('Define a metric first.');
  return state(this.geometry);
 }
 _budget051i(text,operation){
  const value=String(text),s=this._state051i();
  s.stats.maximumStage=Math.max(s.stats.maximumStage,value.length);
  if(value.length>MAX_STAGE)throw Error(
   '0.51i '+operation+' exceeded '+MAX_STAGE+' expression characters; '+
   'the calculation was stopped before another potentially expensive backend operation.'
  );
  return value;
 }
 _cache051i(key,compute){
  const s=this._state051i();
  if(s.memo.has(key)){
   const v=s.memo.get(key);
   s.memo.delete(key);s.memo.set(key,v);
   s.stats.hit++;
   if(key.startsWith('dg:'))s.stats.derivativeHits++;
   return v;
  }
  if(s.pending.has(key))throw Error('Cyclic geometry dependency '+key);
  s.stats.miss++;s.pending.add(key);
  let result;
  try{result=String(compute());result=this._budget051i(result,key);}
  finally{s.pending.delete(key);}
  s.stats.computed++;
  if(result.length<=MAX_ITEM){
   const weight=key.length+result.length;
   while(s.memo.size&&(s.memo.size>=MAX_ENTRIES||s.chars+weight>MAX_CACHE_CHARS)){
    const oldest=s.memo.keys().next().value,v=s.memo.get(oldest);
    s.memo.delete(oldest);s.chars-=oldest.length+v.length;s.stats.evictions++;
   }
   if(weight<=MAX_CACHE_CHARS){s.memo.set(key,result);s.chars+=weight;}
  }
  return result;
 }
 _sum051i(terms){
  // Literal/exact duplicate cancellation before any symbolic expansion.
  const counts=new Map();
  for(const [raw,sign] of terms){
   if(!sign||ZERO(raw)){this._state051i().stats.skipped++;continue;}
   const v=String(raw);
   counts.set(v,(counts.get(v)||0)+sign);
  }
  const arr=[...counts].filter(([,c])=>c!==0);
  if(!arr.length)return '0';
  if(arr.length===1&&arr[0][1]===1)return arr[0][0];
  return this._budget051i(arr.map(([v,c])=>
    (c<0?'-':'+')+(Math.abs(c)===1?'':'('+Math.abs(c)+')*')+'('+v+')'
  ).join('').replace(/^\+/,''),'sum');
 }
 _mul051i(...factors){
  const v=factors.map(String);
  if(v.some(ZERO)){this._state051i().stats.skipped++;return '0';}
  const keep=v.filter(x=>x!=='1'&&x!=='(1)');
  if(!keep.length)return '1';
  if(keep.length===1)return keep[0];
  return this._budget051i(keep.map(x=>'('+x+')').join('*'),'product');
 }
 _clean051i(input,stage){
  const raw=this._budget051i(input,stage);
  if(ZERO(raw)||raw==='1'||raw.length<18||raw.length>2500)return raw;
  let v=raw;
  // Avoid 0.51c norm()->expand. Exact SymEngine transformations only,
  // and only when their result is shorter than the current expression.
  const operations=raw.length>110?['simplify','factor']:['simplify'];
  for(const op of operations){
   try{
    const out=this.call(op,v);
    this._state051i().stats.casCalls++;
    if(out.length<v.length)v=out;
   }catch(e){
    if((typeof WebAssembly!=='undefined'&&e instanceof WebAssembly.RuntimeError)||
       /out of bounds|out of memory/i.test(String(e)))throw e;
    // An optional CAS simplifier may not support a particular expression.
   }
  }
  return v;
 }
 _dg051i(mu,nu,coordinate){
  if(mu>nu)[mu,nu]=[nu,mu];
  const h=this.geometry,expr=h.matrix[mu][nu],axis=h.c[coordinate];
  if(ZERO(expr))return '0';
  return this._cache051i('dg:'+mu+','+nu+','+coordinate,()=>{
   const hasJet=/\bTWJET\d+\b/.test(expr);
   const independent=!hasJet&&!new RegExp('(?:^|[^A-Za-z0-9_])'+axis+
     '(?:$|[^A-Za-z0-9_])').test(expr);
   if(independent)return '0';
   const differentiated=hasJet?this.derivative(expr,axis):
     this.call('differentiate',expr,axis);
   this._state051i().stats.derivatives++;
   return this._clean051i(differentiated,'metric derivative');
  });
 }
 _diff051i(expr,coordinate){
  const h=this.geometry,axis=h.c[coordinate],source=String(expr);
  if(ZERO(source))return '0';
  const key='diff:'+coordinate+':'+source;
  return this._cache051i(key,()=>{
   const hasJet=/\bTWJET\d+\b/.test(source);
   if(!hasJet&&!new RegExp('(?:^|[^A-Za-z0-9_])'+axis+
      '(?:$|[^A-Za-z0-9_])').test(source))return '0';
   if(source.length>6500)throw Error('0.51i derivative input exceeds 6500 characters.');
   this._state051i().stats.derivatives++;
   return this._clean051i(hasJet?this.derivative(source,axis):
     this.call('differentiate',source,axis),'tensor derivative');
  });
 }
 _firstKind051i(a,b,c){
  if(b>c)[b,c]=[c,b];
  return this._cache051i('gammaLower:'+a+','+b+','+c,()=>{
   this._state051i().stats.firstKind++;
   // Gamma_{a b c} = 1/2(d_b g_ac + d_c g_ab - d_a g_bc).
   const v=this._sum051i([
    [this._dg051i(a,c,b),1],
    [this._dg051i(a,b,c),1],
    [this._dg051i(b,c,a),-1]
   ]);
   return ZERO(v)?'0':this._clean051i(this._mul051i('1/2',v),'first kind Christoffel');
  });
 }
 _gamma051i(a,b,c){
  if(b>c)[b,c]=[c,b];
  return this._cache051i('christoffel:'+a+','+b+','+c,()=>{
   const h=this.geometry,terms=[];
   for(let d=0;d<this.dimension;d++){
    const inv=h.inverse[a][d];
    if(ZERO(inv))continue;
    const first=this._firstKind051i(d,b,c);
    if(ZERO(first))continue;
    terms.push([this._mul051i(inv,first),1]);
   }
   return this._clean051i(this._sum051i(terms),'Christoffel');
  });
 }
 _trace051i(coord){
  return this._cache051i('trace:'+coord,()=>{
   const h=this.geometry,n=this.dimension,blocks=h.structural051e?.blocks;
   const terms=[];
   if(blocks?.length>1&&blocks.every(indices=>indices.length<=2)){
    // Fractional derivative of individual matrix-block determinants.
    for(const ix of blocks){
     let det;
     if(ix.length===1)det=h.matrix[ix[0]][ix[0]];
     else{
      const [a,b]=ix;
      det=this._cache051i('detBlock:'+a+','+b,()=>
       this._clean051i(this._sum051i([
        [this._mul051i(h.matrix[a][a],h.matrix[b][b]),1],
        [this._mul051i(h.matrix[a][b],h.matrix[b][a]),-1]
       ]),'block determinant')
      );
     }
     if(ZERO(det))throw Error('Singular metric block.');
     const deriv=this._diff051i(det,coord);
     if(!ZERO(deriv))terms.push([this._mul051i('1/2',deriv,'1/('+det+')'),1]);
    }
   }else{
    // Universal identity valid for every nondegenerate metric.
    // T_c = 1/2 g^{ab} partial_c g_ab, counting symmetric offdiagonal once.
    for(let a=0;a<n;a++)for(let b=a;b<n;b++){
     const inv=h.inverse[a][b];
     if(ZERO(inv))continue;
     const derivative=this._dg051i(a,b,coord);
     if(ZERO(derivative))continue;
     terms.push([this._mul051i(a===b?'1/2':'1',inv,derivative),1]);
    }
   }
   return this._clean051i(this._sum051i(terms),'connection trace');
  });
 }
 _riemannKey051i(a,b,c,d){
  if(c===d)return null;
  return 'riemann:'+a+','+b+','+Math.min(c,d)+','+Math.max(c,d);
 }
 _riemann051i(a,b,c,d){
  if(c===d)return '0';
  if(c>d){
   const result=this._riemann051i(a,b,d,c);
   return ZERO(result)?'0':'-('+result+')';
  }
  return this._cache051i(this._riemannKey051i(a,b,c,d),()=>{
   const terms=[
    [this._diff051i(this._gamma051i(a,d,b),c),1],
    [this._diff051i(this._gamma051i(a,c,b),d),-1]
   ];
   for(let e=0;e<this.dimension;e++){
    terms.push([this._mul051i(this._gamma051i(a,c,e),this._gamma051i(e,d,b)),1]);
    terms.push([this._mul051i(this._gamma051i(a,d,e),this._gamma051i(e,c,b)),-1]);
   }
   return this._clean051i(this._sum051i(terms),'Riemann');
  });
 }
 _canContractCachedRiemann051i(a,b){
  const cache=this._state051i().memo;
  for(let c=0;c<this.dimension;c++){
   const key=this._riemannKey051i(c,a,c,b);
   if(key&&!cache.has(key))return false;
  }
  return true;
 }
 _ricciFromRiemann051i(a,b){
  const terms=[];
  for(let c=0;c<this.dimension;c++)terms.push([this._riemann051i(c,a,c,b),1]);
  this._state051i().stats.ricciFromRiemann++;
  return this._clean051i(this._sum051i(terms),'Ricci from cached Riemann');
 }
 _ricciDirect051i(a,b){
  const terms=[];
  for(let c=0;c<this.dimension;c++){
   terms.push([this._diff051i(this._gamma051i(c,a,b),c),1]);
   terms.push([this._diff051i(this._gamma051i(c,a,c),b),-1]);
   for(let d=0;d<this.dimension;d++){
    terms.push([this._mul051i(this._gamma051i(c,c,d),this._gamma051i(d,a,b)),1]);
    terms.push([this._mul051i(this._gamma051i(c,b,d),this._gamma051i(d,a,c)),-1]);
   }
  }
  this._state051i().stats.ricciDirect++;
  return this._clean051i(this._sum051i(terms),'direct Ricci');
 }
 _ricciTrace051i(a,b){
  const terms=[[this._diff051i(this._trace051i(a),b),-1]];
  for(let c=0;c<this.dimension;c++){
   const gamma=this._gamma051i(c,a,b);
   terms.push([this._diff051i(gamma,c),1]);
   terms.push([this._mul051i(gamma,this._trace051i(c)),1]);
   for(let d=0;d<this.dimension;d++){
    terms.push([this._mul051i(this._gamma051i(c,b,d),this._gamma051i(d,a,c)),-1]);
   }
  }
  this._state051i().stats.ricciTrace++;
  return this._clean051i(this._sum051i(terms),'trace Ricci');
 }
 _ricci051i(a,b){
  if(a>b)[a,b]=[b,a];
  return this._cache051i('ricci:'+a+','+b,()=>{
   if(this._canContractCachedRiemann051i(a,b))
    return this._ricciFromRiemann051i(a,b);
   const metric=this.geometry.matrix;
   let nonDiagonal=false;
   for(let x=0;x<this.dimension;x++)for(let y=x+1;y<this.dimension;y++)
    if(!ZERO(metric[x][y]))nonDiagonal=true;
   return nonDiagonal?this._ricciTrace051i(a,b):this._ricciDirect051i(a,b);
  });
 }
 _scalar051i(){
  return this._cache051i('ricciScalar',()=>{
   const h=this.geometry,terms=[];
   for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
    const inv=h.inverse[a][b];
    if(ZERO(inv))continue;
    const r=this._ricci051i(a,b);
    if(ZERO(r))continue;
    terms.push([this._mul051i(a===b?'1':'2',inv,r),1]);
   }
   return this._clean051i(this._sum051i(terms),'Ricci scalar');
  });
 }
 G(a,b,c){return this._mode051i?this._gamma051i(a,b,c):super.G(a,b,c);}
 R(a,b){return this._mode051i?this._ricci051i(a,b):super.R(a,b);}
 riemann(a,b,c,d){
  return this._mode051i?this._riemann051i(a,b,c,d):super.riemann(a,b,c,d);
 }
 curvature(){return this._mode051i?this._scalar051i():super.curvature();}
 _stats051i(){
  const s=this._state051i(),v=s.stats;
  return 'mode='+ (this._mode051i?'on':'off')+
    ', cacheEntries='+s.memo.size+', cacheChars='+s.chars+
    ', hits='+v.hit+', misses='+v.miss+', evictions='+v.evictions+
    ', derivatives='+v.derivatives+', derivativeHits='+v.derivativeHits+
    ', firstKind='+v.firstKind+', directRicci='+v.ricciDirect+
    ', traceRicci='+v.ricciTrace+', reusedRiemannRicci='+v.ricciFromRiemann+
    ', CAS='+v.casCalls+', skipped='+v.skipped+
    ', maximumStageChars='+v.maximumStage;
 }
 eval(ast){
  // A changed assumption can change simplified forms. Never reuse
  // pre-assumption expressions under a different set of symbol facts.
  if(ast?.kind==='call'&&['assume','clearassumptions'].includes(ast.name)){
   const value=super.eval(ast);
   if(this.geometry)STATES.delete(this.geometry);
   return value;
  }
  if(ast?.kind==='call'){
   if(ast.name==='geometry_mode051i'){
    if(ast.args.length!==1||ast.args[0].kind!=='name'||
       !['on','off'].includes(ast.args[0].value))
      throw Error('Use geometry_mode051i(on) or geometry_mode051i(off).');
    this._mode051i=ast.args[0].value==='on';
    return 'Dependency-driven coordinate geometry '+(this._mode051i?'enabled':'disabled');
   }
   if(ast.name==='geometry_cache051i'){
    if(ast.args.length)throw Error('Use geometry_cache051i().');
    return this._stats051i();
   }
   if(ast.name==='geometry_dependencies051i'){
    if(ast.args.length)throw Error('Use geometry_dependencies051i().');
    return Object.entries(DEPS).map(([node,requires])=>
     node+' <- '+(requires.length?requires.join(', '):'metric definition')).join('; ');
   }
   if(ast.name==='geometry_clearcache051i'){
    if(ast.args.length)throw Error('Use geometry_clearcache051i().');
    const h=this.geometry;
    if(h)STATES.delete(h);
    return '0.51i metric-specific dependency cache cleared';
   }
  }
  return super.eval(ast);
 }
}
root.TensorKernel=DependencyGeometry051i;
})(globalThis);
