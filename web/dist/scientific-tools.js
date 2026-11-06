/* Read-only scientific instrumentation and isolated identity verification.
   Never modify the active worksheet's kernel when checking an identity. */
'use strict';
function inspection(session){
 const k=session.kernel;
 const tensors=[...(k.tensors||new Map())].map(([name,t])=>({
  name,rank:t.variance.length,variance:t.variance.map(v=>v?'^':'_').join(''),
  symmetries:(t.symmetries||[]).map(x=>x.kind+'('+x.slots.join(',')+')'),
  lazy:t.data?.kind==='lazyTensor',cached:t.data?.kind==='lazyTensor'?Object.keys(t.data.cache||{}).length:0,
  components:k.dimension?Math.pow(k.dimension,t.variance.length):0
 }));
 const symbols=[...(k.env||new Map())].filter(([name])=>!/^TW/.test(name)).map(([name,value])=>({name,value:typeof value==='string'?value:'[expression]'}));
 const functions=[...(k.dependencies||new Map())].map(([name,args])=>({name,args:Array.isArray(args)?args.map(String):[]}));
 const memory={rss:0,heapUsed:0}; // Browser does not expose process memory figures
 return {tensors,symbols,functions,dimension:k.dimension||null,coordinates:k.coordinates||[],
   performance:{rss:memory.rss,heapUsed:memory.heapUsed,
   cachedTensorComponents:tensors.reduce((sum,t)=>sum+t.cached,0),
   evaluatedCells:session.records.size,recordedOutputs:[...session.records.values()].reduce((sum,r)=>sum+(r.results?.length||0),0)}};
}
function verifyIdentity(packet,left,right,maxComponents=4096){
 if(!packet)throw Error('Evaluate and save the worksheet before verifying identities.');
 if(typeof left!=='string'||typeof right!=='string'||!left.trim()||!right.trim()||left.length>5000||right.length>5000)throw Error('Enter two nonempty expressions (maximum 5000 characters each).');
 if(!Number.isInteger(maxComponents)||maxComponents<1||maxComponents>4096)throw Error('Component budget must be between 1 and 4096.');
 // Isolated kernel prevents any mutation to the live tensor definitions or history.
 const probe=new TensorKernel(globalThis.__tensoriaWasmModule);
 const state=new WorksheetSession(probe);
 state.import(packet);
 const evaluate=source=>{
  probe.tensorRefs.clear();probe.tensorSerial=0;
  const parsed=globalThis.parseTensor(probe.rewrite(source));
  probe.freeSignature(parsed); // reject invalid Einstein patterns before calculating components
  return probe.eval(parsed);
 };
 const a=evaluate(left),b=evaluate(right);
 const ai=probe.indexed(a),bi=probe.indexed(b);
 if(ai!==bi)throw Error('Identity sides have different tensor ranks (tensor versus scalar).');
 let tested=0,failures=[];
 if(!ai){
  if(Array.isArray(a)||Array.isArray(b))throw Error('Use indexed tensor notation rather than raw arrays.');
  const delta=probe.rational('('+probe.scalar(a)+')-('+probe.scalar(b)+')');
  tested=1;if(delta!=='0')failures.push({indices:[],residual:delta});
 }else{
  probe.validateSumSignature(a.slots,b.slots);
  const n=probe.dimension,rank=a.slots.length,total=Math.pow(n,rank);
  if(total>maxComponents)throw Error('Identity has '+total+' component positions; raise the verification budget explicitly (maximum 4096).');
  const rightOrder=b.slots.map(slot=>a.slots.findIndex(x=>x.name===slot.name&&x.up===slot.up));
  const visit=(indices)=>{
   if(indices.length===rank){
    tested++;
    const rhs=rightOrder.map(j=>indices[j]);
    const delta=probe.rational('('+probe.at(a.data,indices)+')-('+probe.at(b.data,rhs)+')');
    if(delta!=='0'&&failures.length<10)failures.push({indices:indices.map(i=>i+1),residual:delta});
    return;
   }
   for(let j=0;j<n;j++)visit([...indices,j]);
  };
  visit([]);
 }
 return {verified:failures.length===0,tested,rank:ai?a.slots.length:0,failures,limitations:'Equality is checked by the current symbolic simplifier; nonzero residuals may require additional assumptions.'};
}
globalThis.TensoriaScientificTools={inspection,verifyIdentity};
