/* Tensoria Web 0.51c development: frozen SymEngine WASM, stable 0.50 baseline plus additive 0.51 algebra and sparse geometry layers.
 * Each message executes sequentially; first error halts Run All. Kill this worker to stop.
 */
importScripts('vendor/symengine.js','rational.js','kernel.js','tensors.js','curvature.js','tensor-extensions.js','algebra.js','metrics.js','metrics-builtin-041.js','algebra-032a.js','algebra-033.js','geometry-audit-034.js','gr-operators-035.js','gr-dynamics-036.js','gr-verification-037.js','algebra-038.js','equations-040.js','field-equations-041.js','math-043.js','engine-046.js','engine-046rc2.js','engine-046rc3.js','algebra-051b.js','geometry-051c.js','exact-052.js','session.js','scientific-tools.js');
let kernel,session,locked=false;
const ready=SymEngineModule({locateFile:p=>new URL('vendor/'+p,self.location.href).href}).then(m=>{
  globalThis.__tensoriaWasmModule=m;
  kernel=new TensorKernel(m);
  session=new WorksheetSession(kernel);
  postMessage({type:'ready',version:kernel.call('version'),engine:'Tensoria-v0.55-experimental',presets:DefaultMetrics.map(p=>structuredClone(p))});
});
const state=()=>({
  variables:[...kernel.env,...[...kernel.tensors].map(([name,t])=>[name,{kind:'indexed',label:name,slots:t.slots,data:t.data}])].map(([n,v])=>[
    n,kernel.text(v),(kernel.envConditions.get(n)||kernel.tensors.get(n)?.conditions||[]).filter(c=>!session.metricConditions.has(c)).map(c=>kernel.text(c)+' != 0')]),
  dependencies:[...kernel.dependencies],
  metric:kernel.coordinates||kernel.geometry?.c,
  states:session.states()
});
const checkpoint=()=>({session:session.export()});
const replyError=(i,error)=>postMessage({type:'error',i,message:error?.message||String(error),...state(),...checkpoint()});
const activeCustomNames=()=>new Set([...kernel.metricPresets.keys()].filter(name=>!DefaultMetrics.some(p=>p.name.toLowerCase()===name.toLowerCase())).map(n=>n.toLowerCase()));
onmessage=async e=>{
  await ready;
  if(locked)return;
  locked=true;
  try {
    const d=e.data;
    if(d.type==='replace-preset'){
      try{
        const name=String(d.updatedName||'');
        if(DefaultMetrics.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('Built-in metrics cannot be replaced.');
        if(![...kernel.metricPresets.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('This metric does not exist in the saved custom library.');
        if(!Array.isArray(d.presets)||!d.presets.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('Updated metric is missing.');
        // Validate all new presets in an isolated kernel BEFORE changing live state.
        const probe=new TensorKernel(globalThis.__tensoriaWasmModule);
        probe.setMetricPresets(d.presets);
        const p=probe.metricPresets.get(name);
        if(!p)throw Error('Metric name must keep its existing spelling.');
        // Checks the actual metric and associated equations, including matrix symmetry.
        probe.eval(parseTensor('loadmetric('+name+')'));
        session.reset();kernel.setMetricPresets(d.presets);session.layout(d.cells);
        postMessage({type:'presets-replaced',...state(),...checkpoint()});
      }catch(error){postMessage({type:'config-error',message:error.message});}
      return;
    }
    if(d.presets){
      try {
        // A restored kernel may already contain metrics registered using savemetric().
        // Restore only the missing library entries; never overwrite an existing name.
        const known=[...kernel.metricPresets.values()].filter(p=>!DefaultMetrics.some(b=>b.name.toLowerCase()===p.name.toLowerCase()));
        const merged=[...known];
        for(const p of d.presets){
          const existing=[...DefaultMetrics,...merged].find(q=>q.name.toLowerCase()===p.name.toLowerCase());
          if(existing && JSON.stringify(existing)!==JSON.stringify(p))throw Error('Metric '+p.name+' is already defined; it cannot be overwritten.');
          if(!existing)merged.push(p);
        }
        kernel.setMetricPresets(merged);
      }catch(err){postMessage({type:'config-error',message:err.message});return;}
    }
    if(d.type==='save'||d.type==='presets'){
      session.layout(d.cells);
      postMessage({type:d.type==='save'?'saved':'presets-saved',...state(),...checkpoint()});return;
    }
    if(d.type==='restore'){
      try{
        const restoredKernel=new TensorKernel(globalThis.__tensoriaWasmModule);
        const restoredSession=new WorksheetSession(restoredKernel);
        restoredSession.import(d.session);
        kernel=restoredKernel;session=restoredSession;
        // Retain user metric library alongside the restored worksheet snapshot.
        if(d.presets?.length){
          const merged=[...kernel.metricPresets.values()].filter(p=>!DefaultMetrics.some(b=>b.name.toLowerCase()===p.name.toLowerCase()));
          for(const p of d.presets){const old=[...DefaultMetrics,...merged].find(x=>x.name.toLowerCase()===p.name.toLowerCase());if(!old)merged.push(p);else if(JSON.stringify(old)!==JSON.stringify(p))throw Error('Metric '+p.name+' conflicts with the restored library.');}
          kernel.setMetricPresets(merged);
        }
        session.layout(d.cells);
        postMessage({type:'restored',results:session.cells.map(c=>{const r=session.records.get(c.id);return r?session.visible(r.results):null;}),...state(),...checkpoint()});
      }catch(error){kernel=new TensorKernel(globalThis.__tensoriaWasmModule);session=new WorksheetSession(kernel);if(d.presets?.length)kernel.setMetricPresets(d.presets);session.layout(d.cells);postMessage({type:'restore-error',message:error.message,...state(),...checkpoint()});}
      return;
    }
    if(d.type==='layout'){session.layout(d.cells);postMessage({type:'layout',...state(),...checkpoint()});return;}
    if(d.type==='reset'){session.reset();postMessage({type:'reset',...state(),...checkpoint()});return;}
    if(d.type==='inspect'){
      postMessage({type:'inspection',inspection:TensoriaScientificTools.inspection(session),...state()});return;
    }
    if(d.type==='verify'){
      try{postMessage({type:'verification',verification:TensoriaScientificTools.verifyIdentity(session.export(),d.left,d.right,d.maxComponents||4096)});}
      catch(error){postMessage({type:'verification-error',message:error.message});}
      return;
    }
    if(!['run','cell','affected'].includes(d.type))return;
    session.layout(d.cells);
    let indices=d.type==='run'?d.cells.map((_,i)=>i):[d.i];
    if(d.type==='affected'){
      const plan=session.plan(d.i);indices=plan.indices;
      if(plan.rebuild){session.reset();postMessage({type:'rebuild',message:'Rebuilding all cells; dependencies require a new evaluation.'});}
    }
    if(d.type==='run')session.reset();
    kernel.compact=d.compact!==false;
    if(['none','basic','advanced'].includes(d.defaultSimplification)&&d.type==='run')kernel.simplificationLevel=d.defaultSimplification;
    for(const i of indices){
      if(d.cells[i]?.kind==='text')continue;
      const before=activeCustomNames();
      try{
        const results=session.execute(i);
        const savedMetrics=[...kernel.metricPresets].filter(([name])=>!before.has(name.toLowerCase())&&!DefaultMetrics.some(p=>p.name.toLowerCase()===name.toLowerCase())).map(([,p])=>p);
        postMessage({type:'result',i,results,...(savedMetrics.length?{savedMetrics}:{}),...state()});
      }catch(error){replyError(i,error);return;}
    }
    postMessage({type:'done',...state(),...checkpoint()});
  }catch(error){postMessage({type:'fatal',message:error?.message||String(error)});}
  finally{locked=false;}
};
ready.catch(error=>postMessage({type:'fatal',message:'Could not load SymEngine: '+error.message}));


