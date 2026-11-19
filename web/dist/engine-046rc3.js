/* Tensoria 0.46-RC3: validated associated equations + an actual metric line-element display.
 * No field equations are silently imposed. Metric definitions are substituted in
 * geometry, with the unexpanded expression retained solely for presentation.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const parse=root.parseTensor;
if(!Parent||!parse||!Array.isArray(root.DefaultMetrics))throw Error('RC3 needs the RC2 kernel and presets.');
const names=new Set(['sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','exp','log','sqrt','abs','gamma']);
const nameRx=/^[A-Za-z][A-Za-z0-9_]*$/;
function parseEquation(raw){
 if(typeof raw!=='string'||raw.length>8000)throw Error('Each associated equation must be a string of at most 8000 characters.');
 const source=raw.trim().replace(/;\s*$/,'');
 const m=/^([A-Za-z][A-Za-z0-9_]*)\s*:=\s*([A-Za-z][A-Za-z0-9_]*)\s*\(([^()]*)\)\s*=\s*([\s\S]+)$/.exec(source);
 if(!m)throw Error('Use eqName := Function(coordinates) = expression for associated equations.');
 const [,key,name,inside,rhsRaw]=m;
 const args=inside.split(',').map(s=>s.trim());
 if(!key.startsWith('eq')||!nameRx.test(key)||!args.length||args.some(a=>!nameRx.test(a))||new Set(args).size!==args.length)throw Error('Invalid associated equation name or function arguments.');
 const rhs=rhsRaw.trim();
 if(!rhs||rhs.includes(';')||rhs.includes(':='))throw Error('An associated equation needs one mathematical RHS without additional statements.');
 const ast=parse(rhs);
 return {key,name,args,rhs,ast,source:key+' := '+name+'('+args.join(',')+') = '+rhs};
}
function astWalk(node,call){
 if(!node||typeof node!=='object')return;
 if(node.kind==='call')call(node);
 if(node.a)astWalk(node.a,call);
 if(node.b)astWalk(node.b,call);
 for(const x of node.args||node.items||[])astWalk(x,call);
}
function definitions(p){
 const raw=p.associatedEquations||[];
 if(!Array.isArray(raw)||raw.length>p.dependencies.length)throw Error('At most one associated equation per declared function is permitted.');
 const funcs=new Map(p.dependencies.map(d=>[d.name,d.args]));
 const parsed=raw.map(parseEquation),seenNames=new Set(),seenFunctions=new Set();
 for(const e of parsed){
  if(seenNames.has(e.key)||seenFunctions.has(e.name))throw Error('Duplicate associated equation or function definition: '+e.name);
  seenNames.add(e.key);seenFunctions.add(e.name);
  if(!funcs.has(e.name)||JSON.stringify(funcs.get(e.name))!==JSON.stringify(e.args))throw Error('Associated equation '+e.key+' must define a function with exactly its declared coordinates.');
  astWalk(e.ast,call=>{
   if(call.name==='metric'||call.name==='g'||call.name==='loadmetric'||(!names.has(call.name)&&!funcs.has(call.name)))
    throw Error('Unknown or forbidden function in '+e.key+': '+call.name);
   if(funcs.has(call.name)){
    const d=funcs.get(call.name);
    if(call.args.length!==d.length||call.args.some((a,i)=>a.kind!=='name'||a.value!==d[i]))
     throw Error('Associated definitions may reference '+call.name+' only with its declared coordinates.');
   }
  });
 }
 // Acyclic relationships, even when no current metric component uses a function.
 const graph=new Map(parsed.map(e=>[e.name,new Set()]));
 for(const e of parsed)astWalk(e.ast,call=>{if(graph.has(call.name))graph.get(e.name).add(call.name);});
 const visiting=new Set(),visited=new Set();
 function visit(name){
  if(visiting.has(name))throw Error('Circular associated equations involving '+name+'.');
  if(visited.has(name))return;
  visiting.add(name);for(const dep of graph.get(name)||[])visit(dep);
  visiting.delete(name);visited.add(name);
 }
 for(const name of graph.keys())visit(name);
 return parsed;
}
const kerr=root.DefaultMetrics.find(p=>p.name==='kerr');
if(!kerr)throw Error('Kerr preset unavailable');
kerr.associatedEquations=[
 'eqSigma := Sigma(r,theta) = r^2+a^2*cos(theta)^2',
 'eqDelta := Delta(r) = r^2-2*M*r+a^2'
];
for(const p of root.DefaultMetrics)definitions(p);
function serialize(a){
 if(a.kind==='name'||a.kind==='number')return a.value;
 if(a.kind==='unary')return a.op+'('+serialize(a.a)+')';
 if(a.kind==='binary')return '('+serialize(a.a)+')'+a.op+'('+serialize(a.b)+')';
 if(a.kind==='call')return a.name+'('+a.args.map(serialize).join(',')+')';
 throw Error('Expected a scalar expression in metric display.');
}
function matrixAst(a,dim){
 if(!a||a.kind!=='list'||a.items.length!==dim)throw Error('Metric display is not an array with the correct dimension.');
 if(a.items.every(x=>x.kind==='list'&&x.items.length===dim))return a.items.map(x=>x.items.map(serialize));
 if(a.items.some(x=>x.kind==='list'))throw Error('Metric display has mixed row shapes.');
 return a.items.map((v,i)=>a.items.map((_,j)=>i===j?serialize(v):'0'));
}
function displayLatex(k,value){
 return k.tex(value)
  .replace(/\\operatorname\{Sigma\}\\left\(r,\\theta\\right\)/g,'\\Sigma')
  .replace(/\\operatorname\{Delta\}\\left\(r\\right\)/g,'\\Delta');
}
function prettyTerms(k,matrix,coords){
 // Presentation only: traverse each supplied metric coefficient without
 // normalising, expanding, factoring, or changing the metric in memory.
 const terms=[];
 function compact(a,parent=0){
  if(a.kind==='name'||a.kind==='number')return a.value;
  if(a.kind==='call')return a.name+'('+a.args.map(x=>compact(x)).join(',')+')';
  if(a.kind==='unary'){
   const text=a.op+compact(a.a,25);
   return parent>25?'('+text+')':text;
  }
  if(a.kind==='binary'){
   const precedence={'+':10,'-':10,'*':20,'/':20,'^':30};
   const prec=precedence[a.op];
   if(prec===undefined)return serialize(a);
   const left=compact(a.a,prec+(a.op==='^'?1:0));
   const right=compact(a.b,prec+(['-','/'].includes(a.op)?1:0));
   const text=left+a.op+right;
   return parent>prec?'('+text+')':text;
  }
  throw Error('Unsupported metric coefficient AST node.');
 }
 const differential=x=>'\\mathrm{d}'+({theta:'\\theta',phi:'\\phi',tau:'\\tau',lambda:'\\lambda'}[x]||x);
 function signed(a){
  if(a.kind==='unary'&&(a.op==='-'||a.op==='+')){
   const result=signed(a.a);
   return {negative:a.op==='-'?!result.negative:result.negative,node:result.node};
  }
  if(a.kind==='binary'&&(a.op==='*'||a.op==='/')){
   const l=signed(a.a),r=signed(a.b);
   return {negative:l.negative!==r.negative,node:{...a,a:l.node,b:r.node}};
  }
  return {negative:false,node:a};
 }
 for(let i=0;i<coords.length;i++)for(let j=i;j<coords.length;j++){
  const raw=matrix[i][j];
  if(/^\(*\s*0\s*\)*$/.test(raw))continue;
  const {negative,node}=signed(parse(raw));
  const one=node.kind==='number'&&Number(node.value)===1;
  const zero=node.kind==='number'&&Number(node.value)===0;
  if(zero)continue;
  const needsGroup=node.kind==='binary'&&(node.op==='+'||node.op==='-');
  const plain=one?'':needsGroup?'('+compact(node)+')':compact(node);
  let latex=one?'':displayLatex(k,serialize(node));
  if(needsGroup)latex='\\left('+latex+'\\right)';
  const diffs=i===j?differential(coords[i])+'^{2}':differential(coords[i])+'\\,'+differential(coords[j]);
  const textDiff=i===j?'d'+coords[i]+'^2':'d'+coords[i]+' d'+coords[j];
  const coeff=i!==j?['2',latex].filter(Boolean):latex?[latex]:[];
  const textCoeff=i!==j?['2',plain].filter(Boolean):plain?[plain]:[];
  terms.push({negative,latex:(coeff.length?coeff.join('\\,')+'\\,':'')+diffs,
                 plain:(textCoeff.length?textCoeff.join('*')+'*':'')+textDiff});
 }
 return terms;
}
function joinMetricTerms(terms,part){
 if(!terms.length)return '0';
 return terms.map((t,i)=>(i===0?(t.negative?'-':''):(t.negative?' - ':' + '))+t[part]).join('');
}

class AssociatedMetricRC3 extends Parent{
 setMetricPresets(custom){
  if(!Array.isArray(custom))throw Error('Invalid custom metric collection.');
  for(const p of custom){root.validateMetricPreset(p);definitions(p);}
  return super.setMetricPresets(custom);
 }
 currentDefinition(e){
  const value=this.env.get(e.key);
  if(!this.isEquation(value))throw Error('Missing associated equation '+e.key+'.');
  const jet=this.jets.get(String(value.lhs));
  if(!jet||jet.name!==e.name||JSON.stringify(jet.coords)!==JSON.stringify(e.args)||jet.orders.some(x=>x!==0))
   throw Error(e.key+' must define '+e.name+'('+e.args.join(',')+').');
  const rhs=String(value.rhs);
  return {...e,rhs,ast:parse(rhs)};
 }
 // Every associated equation has a true symbolic value. Editing an existing
 // eqName in a worksheet takes precedence over its original preset default.
 prepareEquations(p){
  const defs=definitions(p);
  if(!defs.length)return;
  if(this.coordinates&&JSON.stringify(this.coordinates)!==JSON.stringify(p.coordinates))
   throw Error('Metric coordinates conflict with the current worksheet.');
  this.setDimension(p.coordinates.length);this.setCoordinates(p.coordinates);
  for(const d of p.dependencies){
   const existing=this.dependencies.get(d.name);
   if(existing&&JSON.stringify(existing)!==JSON.stringify(d.args))throw Error('Incompatible dependency for '+d.name+'.');
   if(!existing)super.eval(parse('difalias(['+d.args.join(',')+'],'+d.name+')'));
  }
  for(const e of defs){
   if(this.env.has(e.key)){
    this.currentDefinition(e); // Reject incompatible pre-existing aliases.
    continue;
   }
   const v=this.eval(parse(e.name+'('+e.args.join(',')+') = '+e.rhs));
   if(!this.isEquation(v))throw Error('Invalid associated equation '+e.key+'.');
   this.env.set(e.key,v);this.envConditions.set(e.key,[]);
  }
 }
 eval(a){
  if(a?.kind==='call'&&a.name==='loadmetric'&&a.args?.length===1&&a.args[0]?.kind==='name'){
   const p=this.metricPresets?.get(a.args[0].value);
   if(p)this.prepareEquations(p);
  }
  return super.eval(a);
 }
 // Definitions are evaluated before the metric inverse is computed; leaving
 // them as metadata would yield incorrect curvature for nonconstant helpers.
 defineMetric(args){
  const raw=args[args.length-1];
  if(!raw||raw.kind!=='list')return super.defineMetric(args);
  const present=new Set();astWalk(raw,x=>present.add(x.name));
  const defs=new Map();
  for(const [key,value] of this.env){
   if(!/^eq[A-Za-z0-9_]+$/.test(key)||!this.isEquation(value))continue;
   const jet=this.jets.get(String(value.lhs));
   if(!jet||jet.orders.some(x=>x!==0))continue;
   const coords=this.dependencies.get(jet.name);
   if(!coords||JSON.stringify(jet.coords)!==JSON.stringify(coords))continue;
   defs.set(jet.name,{key,name:jet.name,args:coords,rhs:String(value.rhs),ast:parse(String(value.rhs))});
  }
  // Filter to exactly the functions referenced in the metric and refuse cycles.
  const expand=(node,stack=[])=>{
   if(!node||typeof node!=='object')return node;
   const candidate=node.kind==='call'?node.name:node.kind==='name'&&this.jets.has(node.value)?this.jets.get(node.value).name:null;
   if(candidate&&defs.has(candidate)){
    const d=defs.get(candidate);
    if(stack.includes(candidate))throw Error('Circular associated equation for '+candidate+'.');
    if(node.kind==='call'&&(node.args.length!==d.args.length||node.args.some((a,i)=>a.kind!=='name'||a.value!==d.args[i])))
     throw Error('Use '+candidate+'('+d.args.join(',')+') to apply its associated equation.');
    if(node.kind==='name'){
     const jet=this.jets.get(node.value);
     if(!jet||JSON.stringify(jet.coords)!==JSON.stringify(d.args)||jet.orders.some(x=>x!==0))return node;
    }
    return expand(d.ast,[...stack,candidate]);
   }
   if(node.kind==='binary')return {...node,a:expand(node.a,stack),b:expand(node.b,stack)};
   if(node.kind==='unary')return {...node,a:expand(node.a,stack)};
   if(node.kind==='call')return {...node,args:node.args.map(a=>expand(a,stack))};
   if(node.kind==='list')return {...node,items:node.items.map(a=>expand(a,stack))};
   if(node.kind==='name'&&this.jets.has(node.value)){
    const jet=this.jets.get(node.value);
    if(jet.orders.some(x=>x!==0))throw Error('Associated equations with derivative references are not supported in this version.');
    return {kind:'call',name:jet.name,args:jet.coords.map(parse)};
   }
   return node;
  };
  const updated=expand(raw);
  return super.defineMetric(args.map((arg,i)=>i===args.length-1?updated:arg));
 }
 decorateMetricResult(out){
  const input=out.input, value=out._value??out.value;
  if(typeof input!=='string'||!this.geometry)return out;
  const matched=/^\s*loadmetric\s*\(\s*([A-Za-z][A-Za-z0-9_]*)\s*\)\s*$/.exec(input);
  const direct=/^\s*metric\s*\(/.test(input);
  if(!matched&&!direct)return out;
  try{
   const coords=[...this.geometry.c];
   let metricAst,metricName=matched?.[1]||'Custom metric',specs=[];
   if(matched){
    const p=this.metricPresets.get(metricName);
    if(!p)return out;
    metricName=p.label;metricAst=parse(p.metric);
    specs=definitions(p);
   }else{
    const command=parse(input);
    metricAst=command.args[command.args.length-1];
   }
   const matrix=matrixAst(metricAst,coords.length);
   const referenced=new Set();astWalk(metricAst,x=>referenced.add(x.name));
   if(!matched){
    for(const [key,value] of this.env){
     if(!/^eq[A-Za-z0-9_]+$/.test(key)||!this.isEquation(value))continue;
     const jet=this.jets.get(String(value.lhs));
     if(jet&&referenced.has(jet.name)&&!jet.orders.some(x=>x!==0))specs.push({key,name:jet.name,args:jet.coords});
    }
   }
   const eqs=specs.map(e=>this.currentDefinition(e));
   const terms=prettyTerms(this,matrix,coords);
   // No artificial columns or fixed two-term line breaks. The native view
   // uses horizontal scroll only when the complete expression needs it.
   const mathRows=['\\text{Metric defined ('+coords.length+' dimensions)}'];
   mathRows.push('ds^{2} = '+joinMetricTerms(terms,'latex'));
   const textRows=[value,'ds^2 = '+joinMetricTerms(terms,'plain')];
   if(eqs.length){
    mathRows.push('\\text{This metric has associated equations:}');
    textRows.push('This metric has associated equations:');
    for(const e of eqs){
     const functionLatex=displayLatex(this,e.name+'('+e.args.join(',')+')');
     mathRows.push('\\mathrm{'+e.key+'}:\\quad '+functionLatex+' = '+displayLatex(this,e.rhs));
     textRows.push(e.key+': '+e.name+'('+e.args.join(',')+') = '+this.text(e.rhs));
    }
   }
   out.latex='\\begin{aligned}'+mathRows.join('\\\\')+'\\end{aligned}';
   out.value=textRows.join('\n');
  }catch(error){
   // Failure to *present* a metric must not silently change its mathematics.
   // Leave the verified scalar result and report the formatting diagnostic.
   out.value=String(value)+'\nMetric display unavailable: '+error.message;
  }
  return out;
 }
 run(source){
  const outputs=super.run(source);
  if(!Array.isArray(outputs))return outputs;
  return outputs.map(result=>this.decorateMetricResult(result));
 }
}
root.TensorKernel=AssociatedMetricRC3;
root.TensoriaAssociatedEquations046RC3={parseEquation,definitions,matrixAst};
})(globalThis);
