/* Component tensors: eager up to rank 5, lazy above rank 5; Einstein contractions and Levi-Civita derivatives. */
(function(root){
const Base=root.TensorKernel,parse=root.parseTensor;
const greek={alpha:'\\alpha',beta:'\\beta',gamma:'\\gamma',delta:'\\delta',epsilon:'\\epsilon',zeta:'\\zeta',eta:'\\eta',theta:'\\theta',iota:'\\iota',kappa:'\\kappa',lambda:'\\lambda',mu:'\\mu',nu:'\\nu',xi:'\\xi',omicron:'o',pi:'\\pi',rho:'\\rho',sigma:'\\sigma',tau:'\\tau',upsilon:'\\upsilon',phi:'\\phi',chi:'\\chi',psi:'\\psi',omega:'\\omega',Gamma:'\\Gamma',Delta:'\\Delta',Theta:'\\Theta',Lambda:'\\Lambda',Xi:'\\Xi',Pi:'\\Pi',Sigma:'\\Sigma',Upsilon:'\\Upsilon',Phi:'\\Phi',Psi:'\\Psi',Omega:'\\Omega'};
const nameTex=n=>greek[n]||n.replace(/_/g,'\\_');
class TensorKernel extends Base{
 reset(){this.epoch=(this.epoch||0)+1;super.reset();this.dimension=null;this.coordinates=null;this.tensors=new Map();this.tensorRefs=new Map();this.tensorSerial=0;}
 indexed(v){return v&&v.kind==='indexed';}
 lazy(data){return !!(data&&typeof data==='object'&&data.kind==='lazyTensor');}
 defer(op,rank,fields){return {kind:'lazyTensor',op,rank,...fields,cache:{}};}
 // Component access is the sole force point for deferred tensor expressions.
 // Descriptors are plain objects: worksheets can serialize them without JS closures.
 at(data,indices){
  if(!this.lazy(data))return indices.reduce((v,i)=>v[i],data);
  if(indices.length!==data.rank||indices.some(i=>!Number.isInteger(i)||i<0||i>=this.dimension))throw Error('Invalid tensor component indices.');
  const key=indices.join(',');
  if(Object.prototype.hasOwnProperty.call(data.cache||{},key))return data.cache[key];
  let value;
  if(data.op==='product'){
   const bound=Object.fromEntries(data.slots.map((s,i)=>[s.name,indices[i]]));
   const sum=(j)=>{
    if(j===data.dummy.length)return data.factors.map(f=>'('+this.at(f.data,f.slots.map(s=>s.fixed!==undefined?s.fixed:bound[s.name]))+')').join('*')||'1';
    return Array.from({length:this.dimension},(_,k)=>{bound[data.dummy[j]]=k;return '('+sum(j+1)+')';}).join('+');
   };
   value=this.rational(sum(0));
  }else if(data.op==='reorder'){
   value=this.at(data.source,data.order.map(i=>indices[i]));
  }else if(data.op==='sum'){
   const a=this.at(data.left,indices);
   const b=this.at(data.right,data.order.map(i=>indices[i]));
   value=this.rational('('+a+')'+data.sign+'('+b+')');
  }else if(data.op==='scale'){
   value=this.rational('('+this.at(data.source,indices)+')'+data.operation+'('+data.factor+')');
  }else if(data.op==='variance'){
   value=this.rational(Array.from({length:this.dimension},(_,j)=>{
    const ix=[...indices];ix[data.slot]=j;
    return '('+data.metric[indices[data.slot]][j]+')*('+this.at(data.source,ix)+')';
   }).join('+'));
  }else if(data.op==='covariant'){
   const base=indices.slice(0,-1),c=indices[indices.length-1];
   const terms=[this.derivative(this.at(data.source,base),this.coordinates[c])];
   for(let s=0;s<data.up.length;s++)for(let j=0;j<this.dimension;j++){
    const ix=[...base];ix[s]=j;
    terms.push((data.up[s]?'+':'-')+'('+ (data.up[s]?this.G(base[s],j,c):this.G(j,base[s],c))+')*('+this.at(data.source,ix)+')');
   }
   value=this.rational(terms.join(''));
  }else if(data.op==='sym'){
   const group=data.group,positions=group.positions;
   if(group.kind==='anti'&&positions.length>this.dimension){value='0';}
   else{
    const terms=[];
    const used=new Array(positions.length).fill(false),perm=[];
    const visit=(neg)=>{
     if(perm.length===positions.length){
      const ix=[...indices];for(let k=0;k<positions.length;k++)ix[positions[k]]=indices[positions[perm[k]]];
      terms.push((neg?'-':'')+'('+this.at(data.source,ix)+')');return;
     }
     for(let k=0;k<positions.length;k++)if(!used[k]){
      let inversion=0;for(const j of perm)if(j>k)inversion++;
      used[k]=true;perm.push(k);visit(group.kind==='anti'?(neg!==!!(inversion%2)):false);perm.pop();used[k]=false;
     }
    };
    visit(false);
    let factorial=1;for(let i=2;i<=positions.length;i++)factorial*=i;
    value=this.rational('('+terms.join('+')+')/('+factorial+')');
   }
  }else throw Error('Unsupported deferred tensor operation: '+data.op);
  // Bound the per-expression cache; storing unbounded components would defeat lazy evaluation.
  if(String(value).length<=16384 && Object.keys(data.cache||{}).length<128)(data.cache??={})[key]=value;
  return value;
 }

 scalar(v){if(this.indexed(v))throw Error('A tensor with free indices is not a scalar. Contract it first.');return super.scalar(v);}
 applyRules(v,rules,simultaneous){if(this.indexed(v))return {kind:'indexed',slots:v.slots,data:super.applyRules(v.data,rules,simultaneous)};return super.applyRules(v,rules,simultaneous);}
 mapValue(v,fn){if(this.indexed(v))return {kind:'indexed',slots:v.slots,data:this.mapData(v.data,fn)};return super.mapValue(v,fn);}
 mapData(v,fn){if(this.lazy(v))throw Error('This operation requires component-specific evaluation for deferred tensors.');return Array.isArray(v)?v.map(x=>this.mapData(x,fn)):fn(v);}
 frame(){if(!this.dimension||!this.coordinates)throw Error('Start with dim := N; coord := (coordinate names); before defining tensors.');}
 build(rank,fn,prefix=[]){if(!rank)return fn(prefix);return Array.from({length:this.dimension},(_,i)=>this.build(rank-1,fn,[...prefix,i]));}
 slots(spec){
  const [head,...derivatives]=spec.split(';');
  const slots=[],groups=[];
  let current=null,excluded=false,i=0;
  const token=/\s*([\^_])\s*([A-Za-z][A-Za-z0-9]*|[0-9]+)/y;
  while(i<head.length){
   if(/\s/.test(head[i])){i++;continue;}
   const ch=head[i];
   if(ch==='('||ch==='['){
    if(current)throw Error('Nested tensor (anti)symmetrization groups are not supported.');
    current={kind:ch==='('? 'sym':'anti',positions:[]};excluded=false;i++;continue;
   }
   if(ch===')'||ch===']'){
    if(!current||(current.kind==='sym'&&ch!==')')||(current.kind==='anti'&&ch!==']'))throw Error('Unmatched tensor (anti)symmetrization delimiter.');
    if(excluded)throw Error('Unclosed |...| exclusion in tensor (anti)symmetrization.');
    if(current.positions.length<2)throw Error('Tensor (anti)symmetrization requires at least two selected indices.');
    const variances=current.positions.map(j=>slots[j].up);
    if(variances.some(v=>v!==variances[0]))throw Error('Tensor (anti)symmetrization requires selected indices with the same upper/lower position.');
    if(current.positions.some(j=>slots[j].fixed!==undefined))throw Error('Cannot (anti)symmetrize a fixed component index.');
    groups.push(current);current=null;i++;continue;
   }
   if(ch==='|'){
    if(!current)throw Error('|...| is only valid inside tensor (anti)symmetrization brackets.');
    excluded=!excluded;i++;continue;
   }
   token.lastIndex=i;
   const match=token.exec(head);
   if(!match)throw Error('Use tensor indices like ^a _b, with (...) or [...] for (anti)symmetrization.');
   slots.push(this.indexSlot(match[2],match[1]==='^'));
   if(current&&!excluded)current.positions.push(slots.length-1);
   i=token.lastIndex;
  }
  if(current)throw Error('Unclosed tensor (anti)symmetrization group.');
  if(!slots.length)throw Error('Use indices such as ^a _b in fixed slot order.');
  const deriv=derivatives.flatMap(x=>x.split(/[ ,]+/).filter(Boolean));
  if(deriv.some(x=>!/^_?(?:[A-Za-z][A-Za-z0-9]*|[0-9]+)$/.test(x)))throw Error('Use ;c for a covariant derivative index.');
  return {slots,deriv:deriv.map(x=>x.replace(/^_/,'')),groups};
 }
 // Normalized n-index symmetrization / antisymmetrization on tensor components.
 // Indices excluded by |...| are retained in the array but never permuted.
 symmetrize(data,groups,rank){
  const permutations=(a)=>a.length<2?[a]:a.flatMap((v,i)=>permutations([...a.slice(0,i),...a.slice(i+1)]).map(t=>[v,...t]));
  let result=data;
  for(const group of groups){
   if(rank>5){result=this.defer('sym',rank,{source:result,group});continue;}
   const positions=group.positions,perms=permutations(positions.map((_,i)=>i));
   const divisor=perms.length,original=result;
   result=this.build(rank,ix=>{
    const terms=perms.map(perm=>{
     const indices=[...ix];
     for(let k=0;k<positions.length;k++)indices[positions[k]]=ix[positions[perm[k]]];
     let negative=false;
     if(group.kind==='anti')for(let j=0;j<perm.length;j++)for(let k=j+1;k<perm.length;k++)if(perm[j]>perm[k])negative=!negative;
     return (negative?'-':'')+'('+this.at(original,indices)+')';
    });
    return this.rational('('+terms.join('+')+')/('+divisor+')');
   });
  }
  return result;
 }
 indexSlot(name,up){let fixed;if(/^\d+$/.test(name)){fixed=Number(name)-1;if(!this.dimension||fixed<0||fixed>=this.dimension)throw Error('Component indices run from 1 to dim.');}else if(this.coordinates?.includes(name))fixed=this.coordinates.indexOf(name);return {name,up,...(fixed!==undefined?{fixed}:{})};}
 checkIndices(slots){const seen=new Map();for(const s of slots){if(s.fixed!==undefined)continue;const a=seen.get(s.name)||[];a.push(s);seen.set(s.name,a);}for(const [n,a] of seen){if(a.length>2)throw Error('Index '+n+' occurs more than twice in a product.');if(a.length===2&&a[0].up===a[1].up)throw Error('Repeated index '+n+' must occur once upper and once lower.');}return seen;}
 combine(factors){const slots=factors.flatMap(f=>f.slots),seen=this.checkIndices(slots),free=[...seen.values()].filter(a=>a.length===1).map(a=>a[0]),dummy=[...seen].filter(([,a])=>a.length===2).map(([n])=>n);
 // Ranks 0–5 are materialized; rank 6+ is represented by a serializable component recipe.
 if(free.length>5)return {kind:'indexed',slots:free,data:this.defer('product',free.length,{slots:free,dummy,factors:factors.map(f=>({slots:f.slots,data:f.data}))})};
 const compute=values=>{const indices=Object.fromEntries(free.map((s,i)=>[s.name,values[i]]));const sum=(i)=>{if(i===dummy.length)return factors.map(f=>'('+this.at(f.data,f.slots.map(s=>s.fixed!==undefined?s.fixed:indices[s.name]))+')').join('*')||'1';return Array.from({length:this.dimension},(_,j)=>{indices[dummy[i]]=j;return '('+sum(i+1)+')';}).join('+');};return this.rational(sum(0));};
 const data=this.build(free.length,compute);return free.length?{kind:'indexed',slots:free,data}:data;
 }
 metricData(up){if(!this.geometry)throw Error('Define metric(...) before raising/lowering or taking a covariant derivative.');for(const c of this.geometry.conditions||[])this.activeConditions.add(c);return up?this.geometry.inverse:this.geometry.matrix;}
 variance(data,from,to){let out=data;for(let slot=0;slot<from.length;slot++){if(from[slot]===to[slot])continue;const g=this.metricData(to[slot]),old=out;if(from.length>5){out=this.defer('variance',from.length,{source:old,slot,metric:g});continue;}out=this.build(from.length,ix=>this.rational(Array.from({length:this.dimension},(_,j)=>{const altered=[...ix];altered[slot]=j;return '('+g[ix[slot]][j]+')*('+this.at(old,altered)+')';}).join('+')));}return out;}
 covariant(data,up){this.metricData(false);const rank=up.length;if(rank+1>5)return this.defer('covariant',rank+1,{source:data,up:[...up]});return this.build(rank+1,ix=>{const base=ix.slice(0,rank),c=ix[rank];let terms=[this.derivative(this.at(data,base),this.coordinates[c])];for(let s=0;s<rank;s++)for(let j=0;j<this.dimension;j++){const altered=[...base];altered[s]=j;terms.push((up[s]?'+':'-')+'('+ (up[s]?this.G(base[s],j,c):this.G(j,base[s],c))+')*('+this.at(data,altered)+')');}return this.rational(terms.join(''));});}
 reference(name,spec){this.frame();const {slots,deriv,groups}=this.slots(spec);let data,variance;
 if(name==='g'){if(slots.length!==2)throw Error('g has exactly two slots.');data=this.metricData(false);variance=[false,false];}
 else{const t=this.tensors.get(name);if(!t)throw Error('Undefined tensor '+name+'.');if(t.variance.length!==slots.length)throw Error(name+' has '+t.variance.length+' fixed slots.');data=t.data;variance=t.variance;for(const c of t.conditions)this.activeConditions.add(c);}
 data=this.variance(data,variance,slots.map(s=>s.up));
 if(groups.length)data=this.symmetrize(data,groups,slots.length);
 let up=slots.map(s=>s.up);for(const n of deriv){data=this.covariant(data,up);up.push(false);slots.push(this.indexSlot(n,false));}const result=this.combine([{kind:'indexed',slots,data}]);if(this.indexed(result)){result.label=name;result.displaySpec=spec;}return result;
 }
 rewrite(source){return source.replace(/([A-Za-z][A-Za-z0-9_]*)\s*\{([^{}]*)\}/g,(_,name,spec)=>{const id='TENSORREF'+this.tensorSerial++;this.tensorRefs.set(id,{name,spec});return id;});}
 // Examine free index signatures before evaluating tensor components. This keeps an
 // invalid sum from triggering an expensive curvature or component expansion.
 // Unknown function results (notably output()) retain normal runtime validation.
 freeSignature(ast){
  if(!ast)return null;
  if(ast.kind==='name'){
   const ref=this.tensorRefs.get(ast.value);
   if(ref){const parsed=this.slots(ref.spec);const all=[...parsed.slots,...parsed.deriv.map(name=>this.indexSlot(name,false))];const seen=this.checkIndices(all);return [...seen.values()].filter(occ=>occ.length===1).map(occ=>occ[0]);}
   if(this.tensors.has(ast.value))return null;
   return [];
  }
  if(ast.kind==='number')return [];
  if(ast.kind==='unary')return this.freeSignature(ast.a);
  if(ast.kind==='binary'){
   const a=this.freeSignature(ast.a),b=this.freeSignature(ast.b);
   if(!a||!b)return null;
   if(ast.op==='+'||ast.op==='-'){
    this.validateSumSignature(a,b);
    return a;
   }
   if(ast.op==='*'){
    const seen=this.checkIndices([...a,...b]);
    return [...seen.values()].filter(occ=>occ.length===1).map(occ=>occ[0]);
   }
   if(ast.op==='/'&&b.length===0)return a;
   return a.length||b.length?null:[];
  }
  // A function may return a tensor or an array, so don't infer its rank.
  return null;
 }
 validateSumSignature(left,right){
  if(left.length!==right.length)throw Error('Tensor sum rank mismatch: left has rank '+left.length+' and right has rank '+right.length+'. Addition requires equal ranks and matching free indices.');
  const signature=s=>s.map(i=>(i.up?'^':'_')+i.name).sort().join(' ');
  if(signature(left)!==signature(right))throw Error('Tensor sum index mismatch: the free index names and upper/lower positions must agree (left: '+(signature(left)||'scalar')+'; right: '+(signature(right)||'scalar')+').');
 }
 eval(a){
 if(a.kind==='call'&&a.name==='outputid'){if(!this.outputIDResolver)throw Error('outputid() requires a worksheet session.');if(a.args.length<1||a.args.length>2||a.args[0].kind!=='name')throw Error('Use outputid(c_CELL_ID) or outputid(c_CELL_ID,result).');return this.outputIDResolver(a.args[0].value,a.args.length===2?Number(this.scalar(this.eval(a.args[1]))):undefined);}
 if(a.kind==='call'&&a.name==='output'){if(!this.outputResolver)throw Error('output() is available in a worksheet session.');if(a.args.length<1||a.args.length>2)throw Error('Use output(cell) or output(cell,result).');return this.outputResolver(...a.args.map(x=>Number(this.scalar(this.eval(x)))));}
 if(a.kind==='name'&&a.value==='dim'&&this.dimension)return String(this.dimension);
 if(a.kind==='name'&&a.value==='coord'&&this.coordinates)return [...this.coordinates];
 if(a.kind==='name'&&this.tensors.has(a.value))throw Error('Use indexed notation for tensor '+a.value+'.');
 if(a.kind==='name'&&this.tensorRefs.has(a.value)){const r=this.tensorRefs.get(a.value);return this.reference(r.name,r.spec);}
 if(a.kind==='unary'){const v=this.eval(a.a);if(this.indexed(v)&&this.lazy(v.data))return {...v,data:this.defer('scale',v.slots.length,{source:v.data,operation:'*',factor:a.op==='-'?'-1':'1'})};if(this.indexed(v))return this.mapValue(v,e=>this.norm(a.op+'('+e+')'));return this.norm(a.op+'('+this.scalar(v)+')');}
 if(a.kind==='binary'){
 if(a.op==='+'||a.op==='-')this.freeSignature(a);
 // Flatten multiplication before evaluating references so invalid triple indices
 // cannot disappear in an intermediate contraction.
 if(a.op==='*'){const nodes=[];const flatten=n=>n.kind==='binary'&&n.op==='*'?(flatten(n.a),flatten(n.b)):nodes.push(n);flatten(a);const raw=[];for(const n of nodes)if(n.kind==='name'&&this.tensorRefs.has(n.value)){const r=this.slots(this.tensorRefs.get(n.value).spec);raw.push(...r.slots,...r.deriv.map(name=>this.indexSlot(name,false)));}this.checkIndices(raw);
 const vals=nodes.map(n=>this.eval(n));if(vals.some(v=>this.indexed(v)))return this.combine(vals.map(v=>this.indexed(v)?v:{slots:[],data:this.scalar(v)}));}
 const l=this.eval(a.a),r=this.eval(a.b);if(this.indexed(l)||this.indexed(r)){
 if(a.op==='/'&&this.indexed(l)&&!this.indexed(r)){if(this.lazy(l.data))return {...l,data:this.defer('scale',l.slots.length,{source:l.data,operation:'/',factor:this.scalar(r)})};return this.mapValue(l,e=>this.rational('('+e+')/('+this.scalar(r)+')'));}
 if(['+','-'].includes(a.op)){this.validateSumSignature(this.indexed(l)?l.slots:[],this.indexed(r)?r.slots:[]);}
 if(!['+','-'].includes(a.op)||!this.indexed(l)||!this.indexed(r))throw Error('Use tensor sums, scalar multiplication/division, or explicit indexed products.');
 this.validateSumSignature(l.slots,r.slots);
 const order=r.slots.map(t=>l.slots.findIndex(s=>s.name===t.name));
 if(l.slots.length>5)return {kind:'indexed',slots:l.slots,data:this.defer('sum',l.slots.length,{left:l.data,right:r.data,order,sign:a.op})};
 return {kind:'indexed',slots:l.slots,data:this.build(l.slots.length,ix=>this.rational('('+this.at(l.data,ix)+')'+a.op+'('+this.at(r.data,order.map(i=>ix[i]))+')'))};}
 if(a.op==='=')return this.equation(l,r,[...this.activeConditions]);return this.norm('('+this.scalar(l)+')'+a.op+'('+this.scalar(r)+')');
 }
 if(a.kind==='call'&&a.name==='difalias'){const names=a.args[1]?.kind==='list'?a.args[1].items:[a.args[1]];if(this.tensors.size||names.some(n=>n?.kind==='name'&&(this.coordinates?.includes(n.value)||['dim','coord','g','components','output'].includes(n.value))))throw Error('Declare function dependencies before tensors, using names distinct from coordinates and tensor commands.');}
 if(a.kind==='call'&&a.name==='components'){if(a.args.length!==1)throw Error('Use components(T{^a _b}).');const v=this.eval(a.args[0]);if(this.indexed(v)&&this.lazy(v.data)){if(this.dimension**v.slots.length>4096)throw Error('Full component expansion exceeds 4096 entries. Request specific components instead.');return this.build(v.slots.length,ix=>this.at(v.data,ix));}return this.indexed(v)?v.data:v;}
 if(a.kind==='call'&&a.name==='metric')return this.defineMetric(a.args);
 if(a.kind==='call'&&['ricci','einstein','scalar'].includes(a.name)&&this.geometry){for(const c of this.geometry.conditions||[])this.activeConditions.add(c);const n=a.name,ix=a.args.map(x=>Number(this.eval(x))-1);if(ix.some(x=>!Number.isInteger(x)||x<0||x>=this.dimension))throw Error('Indices run from 1 to dim.');if(n==='scalar'){if(ix.length)throw Error('Use scalar().');return this.curvature();}const component=(i,j)=>n==='ricci'?this.R(i,j):this.rational('('+this.R(i,j)+')-('+this.geometry.matrix[i][j]+')*('+this.curvature()+')/2');if(!ix.length)return this.build(2,v=>component(...v));if(ix.length!==2)throw Error('Use '+n+'(i,j).');return component(...ix);}
 return super.eval(a);
 }
 determinant(m){if(m.length===1)return m[0][0];return this.rational(m[0].map((v,j)=>(j%2?'-':'+')+'('+v+')*('+this.determinant(m.slice(1).map(r=>r.filter((_,i)=>i!==j)))+')').join(''));}
 defineMetric(args){let raw;if(args.length===2){if(args[0].kind!=='list')throw Error('Use metric([coordinates],[diagonal]) or metric(matrix).');const c=args[0].items.map(a=>this.symbol(a));if(this.coordinates&&JSON.stringify(c)!==JSON.stringify(this.coordinates))throw Error('Metric coordinates must match coord exactly.');if(this.dimension&&this.dimension!==c.length)throw Error('Metric size does not match dim.');if(!this.coordinates){this.setDimension(c.length);this.setCoordinates(c);}raw=this.eval(args[1]);}else if(args.length===1){this.frame();raw=this.eval(args[0]);}else throw Error('Use metric([diagonal]) or metric([[matrix rows]]), after dim and coord.');
 const n=this.dimension;if(!Array.isArray(raw)||raw.length!==n)throw Error('Metric shape must match dim.');const matrix=raw.some(Array.isArray)?raw:raw.map((v,i)=>raw.map((_,j)=>i===j?v:'0'));this.checkShape(matrix,2);if(this.tryBlock055?.(matrix))return 'Metric defined (4 dimensions)';for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(this.rational('('+matrix[i][j]+')-('+matrix[j][i]+')')!=='0')throw Error('The metric must be symmetric.');const diagonal=matrix.every((row,i)=>row.every((v,j)=>i===j||this.norm(v)==='0'));const det=diagonal?this.norm(matrix.map((row,i)=>'('+row[i]+')').join('*')):this.determinant(matrix);if(det==='0')throw Error('The metric is singular.');const inverse=diagonal?this.build(2,([i,j])=>i===j?this.norm('1/('+matrix[i][i]+')'):'0'):this.build(2,([i,j])=>this.rational((i+j)%2?'-('+this.determinant(matrix.filter((_,r)=>r!==j).map(row=>row.filter((_,c)=>c!==i)))+')/('+det+')':'('+this.determinant(matrix.filter((_,r)=>r!==j).map(row=>row.filter((_,c)=>c!==i)))+')/('+det+')'));
 if(!/^[+\-\d.()/* ]+$/.test(det))this.activeConditions.add(det);
 this.geometry={diagonal,conditions:[...this.activeConditions],c:this.coordinates,g:matrix.map((r,i)=>r[i]),matrix,inverse,G:new Map(),R:new Map()};return 'Metric defined ('+n+' dimensions)';
 }
 G(a,b,c){if(this.geometry.diagonal)return super.G(a,b,c);if(b>c)[b,c]=[c,b];const h=this.geometry,key=[a,b,c].join(',');if(h.G.has(key))return h.G.get(key);const v=this.rational(h.inverse[a].map((g,d)=>'('+g+')*(('+this.derivative(h.matrix[d][c],h.c[b])+')+('+this.derivative(h.matrix[d][b],h.c[c])+')-('+this.derivative(h.matrix[b][c],h.c[d])+'))/2').join('+'));h.G.set(key,v);return v;}
 curvature(){if(this.geometry.diagonal)return super.curvature();const h=this.geometry;if(h.S!==undefined)return h.S;return h.S=this.rational(h.inverse.flatMap((r,i)=>r.map((v,j)=>'('+v+')*('+this.R(i,j)+')')).join('+'));}
 checkShape(data,rank){if(rank===0){if(Array.isArray(data)||this.isEquation(data)||this.indexed(data))throw Error('Tensor components must be scalar expressions.');this.scalar(data);return;}if(!Array.isArray(data)||data.length!==this.dimension)throw Error('Each tensor axis must have exactly dim components.');data.forEach(v=>this.checkShape(v,rank-1));}
 setDimension(n){if(!Number.isInteger(n)||n<2||n>4)throw Error('dim must be an integer from 2 to 4 in this version.');if(this.coordinates&&this.coordinates.length!==n)throw Error('dim does not match the number of coordinates; restart before changing the frame.');this.dimension=n;}
 setCoordinates(c){if(!this.dimension)throw Error('Declare dim before coord.');if(c.length!==this.dimension)throw Error('dim is '+this.dimension+' but coord contains '+c.length+' coordinates.');if(new Set(c).size!==c.length||c.some(x=>! /^[A-Za-z][A-Za-z0-9_]*$/.test(x)||['pi','Pi','E','dim','coord','g'].includes(x)||this.env.has(x)||this.dependencies.has(x)||this.tensors.has(x)))throw Error('Coordinates must be distinct, unassigned symbol names (not constants).');if(this.coordinates&&JSON.stringify(c)!==JSON.stringify(this.coordinates))throw Error('Use restart before changing coordinates.');this.coordinates=[...c];}
 output(input,value,assignment,start){const conditions=[...this.activeConditions];this.last=value;this.lastConditions=conditions;this.history.push({value:structuredClone(value),conditions});return {_value:structuredClone(value),_conditions:conditions,_epoch:this.epoch,input,value:this.text(value),latex:this.tex(value),assignment,ms:performance.now()-start,conditions:conditions.map(c=>({text:this.text(c)+' != 0',latex:this.tex(c)+'\\ne 0'}))};}
 run(source){if(source.length>20000)throw Error('Worksheet exceeds 20,000 characters.');const clean=source.replace(/#[^\n]*/g,''),chunks=[];let buf='',depth=0;for(let i=0;i<clean.length;i++){const c=clean[i];if('([{'.includes(c))depth++;if(')]}'.includes(c))depth--;if(depth<0)throw Error('Unmatched closing bracket.');if(c==='\n'&&depth===0&&(/[+*/^=,-]$/.test(buf.trim())||/^[+*/^=-]/.test(clean.slice(i+1).trimStart()))){buf+=' ';continue;}if(depth===0&&(c===';'||c==='\n'||c===':'&&clean[i+1]!=='=')){if(buf.trim())chunks.push(buf.trim());buf='';}else buf+=c;}if(depth)throw Error('Unclosed bracket.');if(buf.trim())chunks.push(buf.trim());let out=[];
 for(let chunk of chunks){const start=performance.now();this.activeConditions=new Set();if(chunk==='restart')chunk='restart()';let m;
 if((m=chunk.match(/^dim\s*:=\s*(\d+)$/))){this.setDimension(Number(m[1]));out.push(this.output(chunk,String(this.dimension),'dim',start));continue;}
 if((m=chunk.match(/^coord\s*:=\s*[\[(]([^\])]+)[\])]$/))){const c=m[1].split(',').map(x=>x.trim());this.setCoordinates(c);out.push(this.output(chunk,c,'coord',start));continue;}
 if(/^(dim|coord)\s*:=/.test(chunk))throw Error('Use dim := 4; coord := (t,r,theta,phi);');
 if((m=chunk.match(/^([A-Za-z][A-Za-z0-9_]*)\s*\{([^{}]*)\}\s*:=\s*([\s\S]+)$/))){this.frame();const name=m[1],{slots,deriv,groups}=this.slots(m[2]);if(groups.length)throw Error('Define tensor free slots without (anti)symmetrization brackets on the left; apply (...) or [...] on the right.');if(deriv.length)throw Error('Assign tensor components, not a covariant derivative.');if(slots.some(s=>s.fixed!==undefined))throw Error('Use abstract free indices to define a whole tensor; fixed components are read-only.');if(new Set(slots.map(s=>s.name)).size!==slots.length)throw Error('A tensor definition needs distinct free indices.');if(['g','dim','coord'].includes(name)||this.env.has(name)||this.dependencies.has(name)||this.coordinates.includes(name))throw Error('Tensor name is reserved or already used.');const expression=parse(this.rewrite(m[3]).replace(/%+/g,p=>' TWPREVIOUS'+p.length+' '));this.freeSignature(expression);const rhs=this.eval(expression);let data;if(this.indexed(rhs)){this.validateSumSignature(slots,rhs.slots);const order=rhs.slots.map(t=>slots.findIndex(s=>s.name===t.name));data=slots.length>5?this.defer('reorder',slots.length,{source:rhs.data,order}):this.build(slots.length,ix=>this.at(rhs.data,order.map(i=>ix[i])));}else{data=rhs;this.checkShape(data,slots.length);}
 const old=this.tensors.get(name);if(old&&old.variance.length!==slots.length)throw Error('Tensor rank is fixed. Use a different name or restart.');const value={kind:'indexed',slots,data,label:name};this.tensors.set(name,{slots:slots.map(s=>({...s})),data,variance:slots.map(s=>s.up),conditions:[...this.activeConditions]});out.push(this.output(chunk,value,name,start));continue;}
 const assign=chunk.match(/^([A-Za-z][A-Za-z0-9_]*)\s*:=/);if(assign&&(this.tensors.has(assign[1])||this.coordinates?.includes(assign[1])))throw Error('Cannot overwrite a tensor or coordinate with a scalar.');out.push(...super.run(this.rewrite(chunk)));}
 return out;
 }
 text(v){if(this.indexed(v))return (v.label||'Tensor')+'{'+(v.displaySpec||v.slots.map(s=>(s.up?'^':'_')+s.name).join(' '))+'} = '+(this.lazy(v.data)?'[lazy tensor, rank '+v.slots.length+'; use indexed components or components()]':super.text(v.data));return super.text(v);}
 tex(v){if(this.indexed(v)){const spec=v.displaySpec?this.slots(v.displaySpec):{slots:v.slots,deriv:[]};return (v.label?nameTex(v.label):'\\mathcal{T}')+spec.slots.map(s=>'{}'+(s.up?'^':'_')+'{'+nameTex(s.name)+'}').join('')+(spec.deriv.length?'{}_{;'+spec.deriv.map(nameTex).join(' ' )+'}':'')+' = '+(this.lazy(v.data)?'\\mathrm{deferred}':super.tex(v.data));}let result=super.tex(v);if(typeof v==='string'&&greek[v])return greek[v];for(const [n,t] of Object.entries(greek)){if(['Phi','phi','theta','rho','Lambda','lambda','gamma','kappa','nu','pi'].includes(n))continue;result=result.replace(new RegExp('(?<![A-Za-z\\\\])'+n+'(?![A-Za-z])','g'),()=>t);}return result;}
}
root.TensorKernel=TensorKernel;
})(globalThis);

