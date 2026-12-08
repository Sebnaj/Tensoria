/* Tensoria 0.51g — opt-in, metric-independent Ricci planner.
 *
 * Load AFTER geometry-051f-experimental.js and BEFORE session.js.
 * Does not replace 0.51c's Ricci, RicciScalar, Riemann or Kretschmann.
 *
 * Three complementary calculation paths:
 *   - factored connection/direct Ricci from v0.51f
 *   - factored connection/determinant-trace Ricci (this layer)
 *   - sparse scalar contraction over only nonzero inverse metric entries
 *
 * Uses only generic metric structure; no Kerr name or formula checks.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const stores=new WeakMap();
const MAX_STAGE=18000;
function stateFor(h){
  let s=stores.get(h);
  if(!s){
    s={
      traces:new Map(),ricci:new Map(),scalars:new Map(),plan:null,blockDetFactors:null,
      stats:{traceComputations:0,traceHits:0,ricciTrace:0,ricciDirect:0,
        ricciHits:0,scalarContractions:0,skippedProducts:0,
        largestStage:0,stageSimplifications:0}
    };
    stores.set(h,s);
  }
  return s;
}
class RicciPlanner051g extends Parent{
  _state051g(){
    if(!this.geometry)throw Error('Define a metric before curvature calculations.');
    return stateFor(this.geometry);
  }
  _stage051g(expression,description){
    const value=String(expression),s=this._state051g();
    s.stats.largestStage=Math.max(s.stats.largestStage,value.length);
    if(value.length>MAX_STAGE)
      throw Error('0.51g '+description+' exceeded the '+MAX_STAGE+
        '-character symbolic budget before scalar contraction; use component mode or a simpler metric.');
    s.stats.stageSimplifications++;
    return this._compact051f(value,description);
  }
  _plan051g(){
    const s=this._state051g();
    if(s.plan)return s.plan;
    const h=this.geometry,n=this.dimension;
    let offDiagonal=0,nonzeroInverse=0,nonzeroMetric=0;
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      if(!this._zero(h.inverse[a][b]))nonzeroInverse++;
      if(!this._zero(h.matrix[a][b]))nonzeroMetric++;
      if(a<b && (!this._zero(h.matrix[a][b])||!this._zero(h.matrix[b][a])))offDiagonal++;
    }
    // The plan is a cheap structural heuristic. It is NOT a measured
    // guarantee and cannot infer computational complexity from zero pattern.
    const hasBlockDet=Boolean(h.structural051e?.determinant);
    const det=hasBlockDet?String(h.structural051e.determinant):null;
    const useBlocks=Boolean(h.structural051e?.blocks?.length>1 &&
      h.structural051e.blocks.every(b=>b.length<=2));
    const useDet=Boolean(det&&det.length>0&&det.length<=1500);
    const method=offDiagonal>0?'trace':'direct';
    return s.plan={
      dimension:n,method,traceMethod:useBlocks?'blocks':useDet?'determinant':'metric',
      offDiagonal,nonzeroInverse,nonzeroMetric,
      blocks:h.structural051e?.blocks?.map(b=>[...b])||null,
      determinantChars:det?.length??null,
      reason:offDiagonal>0?
        'non-diagonal metric: determinant/connection-trace Ricci':
        'diagonal metric: direct sparse Ricci'
    };
  }
  _traceMetric051g(mu){
    const h=this.geometry,g=this._graph051f(),terms=[];
    // T_mu=1/2 g^{ab} partial_mu(g_ab), using g and g^{-1}
    // symmetry to avoid duplicate off-diagonal products.
    for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
      const inv=h.inverse[a][b];
      if(this._zero(inv)){this._state051g().stats.skippedProducts++;continue;}
      const deriv=this._diff051f(h.matrix[a][b],h.c[mu]);
      if(this._zero(deriv))continue;
      terms.push([g.prod(a===b?'1/2':'1',inv,deriv),1]);
    }
    return this._stage051g(g.sum(terms),'connection trace (metric)');
  }
  _traceDet051g(mu){
    const h=this.geometry,det=h.structural051e?.determinant;
    if(!det||det==='0')throw Error('No verified structural determinant to use for connection trace.');
    // In nondegenerate regions: Gamma^a_(mu a) = d_mu(det g)/(2 det g).
    // This avoids log/sqrt and is valid for either metric signature.
    const deriv=this._diff051f(det,h.c[mu]);
    if(this._zero(deriv))return '0';
    const g=this._graph051f();
    return this._stage051g(g.prod(deriv,'1/(2*('+det+'))'),'connection trace (determinant)');
  }
  _blockFactors051g(){
    const h=this.geometry,s=this._state051g();
    if(s.blockDetFactors)return s.blockDetFactors;
    const blocks=h.structural051e?.blocks;
    if(!blocks?.length || blocks.some(b=>b.length>2))
      throw Error('Block determinant trace requires 1x1 or 2x2 metric blocks.');
    const graph=this._graph051f(),factors=[];
    for(const indices of blocks){
      if(indices.length===1){
        factors.push(h.matrix[indices[0]][indices[0]]);
        continue;
      }
      const [a,b]=indices;
      // Exact 2x2 block determinant, retained as a factored expression.
      const det=graph.sum([
        [graph.prod(h.matrix[a][a],h.matrix[b][b]),1],
        [graph.prod(h.matrix[a][b],h.matrix[b][a]),-1]
      ]);
      factors.push(this._stage051g(det,'2x2 block determinant'));
    }
    s.blockDetFactors=factors;
    return factors;
  }
  _traceBlocks051g(mu){
    const g=this._graph051f(),h=this.geometry,terms=[];
    // det(g)=product det(block); d log|det g| =
    // sum_B d(det B)/(det B). No expanded total determinant is needed.
    for(const factor of this._blockFactors051g()){
      if(this._zero(factor))throw Error('Degenerate metric block.');
      const derivative=this._diff051f(factor,h.c[mu]);
      if(this._zero(derivative))continue;
      terms.push([g.prod('1/2',derivative,'1/('+factor+')'),1]);
    }
    return this._stage051g(g.sum(terms),'connection trace (blocks)');
  }
  connectionTrace051g(mu,source='auto'){
    if(!Number.isInteger(mu)||mu<0||mu>=this.dimension)throw Error('Invalid trace coordinate index.');
    if(!['auto','metric','determinant','blocks'].includes(source))throw Error('Unknown trace method.');
    const s=this._state051g(),selected=source==='auto'?this._plan051g().traceMethod:source;
    const key=selected+':'+mu;
    if(s.traces.has(key)){s.stats.traceHits++;return s.traces.get(key);}
    // Cache only successfully completed expressions: a thrown or timed-out
    // computation must never populate a partially valid result.
    const result=selected==='metric'?this._traceMetric051g(mu):
      selected==='blocks'?this._traceBlocks051g(mu):this._traceDet051g(mu);
    s.traces.set(key,result);s.stats.traceComputations++;
    return result;
  }
  ricciTraceFactored051g(a,b,traceSource='auto'){
    if(a>b)[a,b]=[b,a];
    const st=this._state051g(),mode=traceSource==='auto'?this._plan051g().traceMethod:traceSource;
    const key='trace:'+mode+':'+a+','+b;
    if(st.ricci.has(key)){st.stats.ricciHits++;return st.ricci.get(key);}
    const h=this.geometry,g=this._graph051f(),Ta=this.connectionTrace051g(a,mode);
    const derivativeTrace=this._diff051f(Ta,h.c[b]),outer=[];
    if(!this._zero(derivativeTrace))outer.push([derivativeTrace,-1]);
    for(let c=0;c<this.dimension;c++){
      const local=[];
      const gamma=this.gamma051f(c,a,b);
      if(!this._zero(gamma)){
        const dg=this._diff051f(gamma,h.c[c]);
        if(!this._zero(dg))local.push([dg,1]);
        const trace=this.connectionTrace051g(c,mode);
        if(!this._zero(trace))local.push([g.prod(gamma,trace),1]);
      }
      for(let d=0;d<this.dimension;d++){
        const first=this.gamma051f(c,b,d);
        if(this._zero(first)){st.stats.skippedProducts++;continue;}
        const second=this.gamma051f(d,a,c);
        if(this._zero(second)){st.stats.skippedProducts++;continue;}
        local.push([g.prod(first,second),-1]);
      }
      if(local.length){
        const sum=g.sum(local);
        if(!this._zero(sum))
          outer.push([this._stage051g(sum,'trace Ricci contribution'),1]);
      }
    }
    const result=this._stage051g(g.sum(outer),'trace Ricci component');
    st.ricci.set(key,result);st.stats.ricciTrace++;
    return result;
  }
  ricciPlanned051g(a,b,mode='auto'){
    if(a>b)[a,b]=[b,a];
    if(!['auto','direct','trace'].includes(mode))throw Error('Ricci mode must be auto, direct, or trace.');
    const st=this._state051g(),method=mode==='auto'?this._plan051g().method:mode;
    const key=method+':'+a+','+b;
    if(st.ricci.has(key)){st.stats.ricciHits++;return st.ricci.get(key);}
    const value=method==='trace'?
      this.ricciTraceFactored051g(a,b):this.ricciFactored051f(a,b);
    st.ricci.set(key,value);
    if(method==='direct')st.stats.ricciDirect++;
    return value;
  }
  scalarPlanned051g(mode='auto'){
    if(!['auto','direct','trace'].includes(mode))throw Error('Scalar Ricci mode must be auto, direct, or trace.');
    const st=this._state051g(),method=mode==='auto'?this._plan051g().method:mode;
    if(st.scalars.has(method))return st.scalars.get(method);
    const h=this.geometry,g=this._graph051f(),byRow=[];
    // Fuse sparse inverse metric contraction. Never materialize a dense
    // Ricci tensor, and exploit R_ab=R_ba to halve off-diagonal work.
    for(let a=0;a<this.dimension;a++){
      const row=[];
      for(let b=a;b<this.dimension;b++){
        const inv=h.inverse[a][b];
        if(this._zero(inv)){st.stats.skippedProducts++;continue;}
        const ricci=this.ricciPlanned051g(a,b,method);
        if(this._zero(ricci))continue;
        row.push([g.prod(a===b?'1':'2',inv,ricci),1]);
      }
      if(row.length){
        const subtotal=this._stage051g(g.sum(row),'Ricci scalar row');
        if(!this._zero(subtotal))byRow.push([subtotal,1]);
      }
    }
    const result=this._stage051g(g.sum(byRow),'Ricci scalar');
    st.scalars.set(method,result);st.stats.scalarContractions++;
    return result;
  }
  plannerInfo051g(){
    const p=this._plan051g(),s=this._state051g().stats;
    return '0.51g method='+p.method+
      ', trace='+p.traceMethod+', dim='+p.dimension+
      ', offdiag='+p.offDiagonal+', inverseNonzero='+p.nonzeroInverse+
      ', blocks='+(p.blocks?JSON.stringify(p.blocks):'none')+
      ', traceComputations='+s.traceComputations+', traceHits='+s.traceHits+
      ', ricciTrace='+s.ricciTrace+', ricciDirect='+s.ricciDirect+
      ', ricciHits='+s.ricciHits+', scalarContractions='+s.scalarContractions+
      ', skippedProducts='+s.skippedProducts+
      ', largestStage='+s.largestStage+', stageSimplifications='+s.stageSimplifications;
  }
  eval(ast){
    const name=ast?.kind==='call'?ast.name:null;
    const commands=['ricci_planned051g','ricci_direct051g','ricci_trace051g',
      'scalar_planned051g','scalar_direct051g','scalar_trace051g',
      'connectiontrace051g','geometry_plan051g'];
    if(!commands.includes(name))return super.eval(ast);
    this.metricData(false);
    if(name==='geometry_plan051g'){
      if(ast.args.length)throw Error('Use geometry_plan051g().');
      return this.plannerInfo051g();
    }
    if(name.startsWith('scalar_')){
      if(ast.args.length)throw Error('Use '+name+'().');
      const mode=name==='scalar_direct051g'?'direct':name==='scalar_trace051g'?'trace':'auto';
      return this.scalarPlanned051g(mode);
    }
    const count=name==='connectiontrace051g'?1:2;
    if(ast.args.length!==count)throw Error('Use '+name+'('+ (count===1?'i':'i,j') +').');
    const indices=ast.args.map(arg=>Number(this.scalar(super.eval(arg)))-1);
    if(indices.some(i=>!Number.isInteger(i)||i<0||i>=this.dimension))
      throw Error('Indices run from 1 to dimension.');
    if(count===1)return this.connectionTrace051g(indices[0]);
    const mode=name==='ricci_direct051g'?'direct':name==='ricci_trace051g'?'trace':'auto';
    return this.ricciPlanned051g(indices[0],indices[1],mode);
  }
}
root.TensorKernel=RicciPlanner051g;
})(globalThis);
