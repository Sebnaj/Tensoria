'use strict';
// JSON line IPC for Tensoria macOS, using the authoritative web v0.9 mathematical engine.
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const readline = require('readline');
const dir = __dirname;
vm.runInThisContext(fs.readFileSync(path.join(dir,'symengine.js'),'utf8'),{filename:'symengine.js'});
for (const file of ['rational','kernel','tensors','curvature','tensor-extensions','algebra','metrics','algebra-032a','algebra-033','geometry-audit-034','gr-operators-035','gr-dynamics-036','session']) require('./'+file+'.js');
const {inspection,verifyIdentity} = require('./scientific-tools.js');
const emit = message => process.stdout.write(JSON.stringify(message)+'\n');
function metricDetails(session){
  const k=session.kernel, g=k.geometry;
  if(!g||!Array.isArray(g.matrix)||!Array.isArray(k.coordinates))return null;
  // Inspectors receive printable mathematics; raw TWJET identifiers remain private to the kernel.
  const matrix=g.matrix.map(row=>row.map(value=>k.text(String(value))));
  const declaration=session.cells.findLast?.(cell=>/\bloadmetric\s*\(/.test(cell.source||''));
  const name=declaration?.source?.match(/\bloadmetric\s*\(\s*([A-Za-z][A-Za-z0-9_]*)\s*\)/)?.[1]||null;
  return {name,dimension:k.dimension,coordinates:[...k.coordinates],matrix,
    diagonal:!!g.diagonal,dependencies:[...k.dependencies.keys()]};
}
(async () => {
  const wasm = fs.readFileSync(path.join(dir,'symengine.wasm'));
  const module = await SymEngineModule({wasmBinary:wasm});
  globalThis.__tensoriaWasmModule = module;
  const kernel = new TensorKernel(module);
  const session = new WorksheetSession(kernel);
  emit({type:'ready',version:kernel.call('version'),engine:'web-v0.9'});
  for await (const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})) {
    let id;
    try {
      const request=JSON.parse(line); id=request.id;
      if(!['runAll','runCell','runAffected','reset','metrics','restore','inspect','verify'].includes(request.type)) throw Error('Unknown request');
      if(request.type==='inspect'){
        if(request.snapshotString && !session.records.size)session.import(JSON.parse(request.snapshotString));
        emit({id,ok:true,inspection:inspection(session)});continue;
      }
      if(request.type==='verify'){
        const packet=request.snapshotString?JSON.parse(request.snapshotString):session.export();
        emit({id,ok:true,verification:verifyIdentity(packet,request.left,request.right,request.maxComponents||4096)});continue;
      }
      if(request.type==='reset'){session.reset(); emit({id,ok:true,outputs:[],snapshotString:JSON.stringify(session.export())});continue;}
      if(request.type==='metrics'){
        kernel.setMetricPresets(request.presets||[]);
        emit({id,ok:true,presets:[...kernel.metricPresets.values()]}); continue;
      }
      if(request.type==='restore'){
        session.import(JSON.parse(request.snapshotString));
        emit({id,ok:true,states:session.states(),metric:metricDetails(session),inspection:inspection(session),snapshotString:JSON.stringify(session.export())});continue;
      }
      if(request.snapshotString && !session.records.size){
        try{session.import(JSON.parse(request.snapshotString));}catch(err){
          emit({id,ok:false,error:'Saved mathematical state cannot be restored: '+err.message+' Run All to rebuild.',requiresRebuild:true});continue;
        }
      }
      if(request.presets && !request.snapshotString) kernel.setMetricPresets(request.presets);
      session.layout(request.cells);
      if(request.type==='runAll') session.reset();
      // Preferences are defaults for newly initialized sessions, not a replacement for
      // explicit simplification(...) directives recorded in an existing worksheet.
      if((request.type==='runAll'||(!request.snapshotString&&!session.records.size)) &&
         ['none','basic','advanced'].includes(request.defaultSimplification)) {
        session.kernel.simplificationLevel=request.defaultSimplification;
      }
      let indices;
      if(request.type==='runAll') indices=request.cells.map((_,i)=>i);
      else if(request.type==='runAffected'){
        const plan=session.plan(request.index);
        if(plan.rebuild) session.reset();
        indices=plan.indices;
      } else indices=[request.index];
      const outputs=[];
      const savedMetrics=[];
      let failedIndex=null;
      for (const index of indices){
        if(request.cells[index]?.kind==='text') continue;
        if(request.trackProgress)emit({id,type:'progress',index});
        try{const oldNames=new Set([...session.kernel.metricPresets.keys()].map(n=>n.toLowerCase()));
          const results=session.execute(index); outputs.push({index,results});
          for(const [name,preset] of session.kernel.metricPresets){
            if(!oldNames.has(name.toLowerCase()))savedMetrics.push(preset);
          }
        }
        catch(error){failedIndex=index;outputs.push({index,error:error.message||String(error)});break;}
      }
      emit({id,ok:true,halted:failedIndex!==null,failedIndex,outputs,savedMetrics,states:session.states(),metric:metricDetails(session),inspection:inspection(session),snapshotString:JSON.stringify(session.export())});
    }catch(error){emit({id,ok:false,error:error.message||String(error)});}
  }
})().catch(error=>{emit({type:'fatal',error:error.stack||String(error)});process.exitCode=1;});
