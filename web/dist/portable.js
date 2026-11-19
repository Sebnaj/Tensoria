/* Native .tw (Swift Codable) source and compatible engine snapshot interchange. */
(function(root){
'use strict';
const uuidRx=/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const isMacTW=d=>d&&d.formatVersion===1&&uuidRx.test(d.id||'')&&typeof d.title==='string'&&Array.isArray(d.cells)&&d.cells.length>0&&d.cells.length<=2000&&d.cells.every(c=>uuidRx.test(c.id||'')&&typeof c.source==='string'&&c.source.length<=20000&&(!c.kind||['text','calculation'].includes(c.kind)));
const uuidFromHex=id=>{const hex=id.replace(/-/g,'').toLowerCase();if(!/^[0-9a-f]{32}$/.test(hex))throw Error('Invalid worksheet cell ID for .tw export.');return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-').toUpperCase()};
const checksum=text=>{let n=2166136261;for(let i=0;i<text.length;i++){n^=text.charCodeAt(i);n=Math.imul(n,16777619);}return(n>>>0).toString(16)};
function transformPacket(packet,ids){if(!packet||packet.format!=='tensor-session')return null;
 // Engine snapshots embed cell IDs as map keys and dependency values.
 function walk(x){if(typeof x==='string')return ids.get(x)||x;if(Array.isArray(x))return x.map(walk);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[ids.get(k)||k,walk(v)]));return x;}
 const out=structuredClone(packet);out.data=walk(out.data);out.checksum=checksum(JSON.stringify(out.data));return out;
}
function nativeOutputs(cells){
 const results=Object.create(null);
 for(const c of cells){
  if(c.kind==='text'||(!Array.isArray(c.results)&&!c.error))continue;
  const entries=(Array.isArray(c.results)?c.results:[]).slice(0,256).map(r=>({
   input:String(r.input||c.source).slice(0,20000),value:String(r.value||'').slice(0,250000),
   latex:String(r.latex||'').slice(0,250000),assignment:r.assignment||null,
   ms:Number.isFinite(r.milliseconds)?r.milliseconds:0,
   conditions:(Array.isArray(r.conditions)?r.conditions:[]).slice(0,128).map(text=>({text:String(text),latex:String(text)}))
  }));
  if(entries.length||c.error)results[c.id]={results:entries,error:c.error?String(c.error):null,stale:true,nativeSaved:true};
 }
 return results;
}
function importTW(d){
 if(!isMacTW(d))throw Error('Not a valid Tensoria macOS .tw version 1 file.');
 if(new Set(d.cells.map(c=>c.id.toUpperCase())).size!==d.cells.length)throw Error('Duplicate IDs in .tw file.');
 const cells=d.cells.map(c=>({id:c.id,label:c.kind==='text'?'Markdown':'Calculation',kind:c.kind==='text'?'text':'calculation',source:c.source,collapsed:!!c.collapsed}));
 const doc={title:d.title||'Imported Tensoria',cells,compact:true};
 if(d.metricDetails&&typeof d.metricDetails==='object')doc.metricDetails=d.metricDetails;
 const importedOutputs=nativeOutputs(d.cells);
 if(Object.keys(importedOutputs).length)doc.importedOutputs=importedOutputs;
 if(typeof d.symbolicState==='string'){
  try{const snapshot=JSON.parse(d.symbolicState);
   if(snapshot&&snapshot.format==='tensor-session'&&snapshot.version===1&&snapshot.data&&typeof snapshot.checksum==='string')doc.session=snapshot;
  }catch{ /* Preserve native source/results: user can safely Run all. */ }
 }
 return doc;
}
function exportTW(doc,outputs){
 const ids=new Map(doc.cells.map(c=>[c.id,uuidFromHex(c.id)]));const uuid=crypto.randomUUID().toUpperCase();
 const cells=doc.cells.map(c=>({id:ids.get(c.id),source:c.source,kind:c.kind==='text'?'text':'calculation',results:(outputs.get(c.id)?.results||[]).map(r=>({id:crypto.randomUUID().toUpperCase(),input:r.input||c.source,value:r.value||'',latex:r.latex||'',assignment:r.assignment||null,milliseconds:Number(r.ms)||0,conditions:(r.conditions||[]).map(x=>x.text||String(x))})),error:outputs.get(c.id)?.error||null,stale:!!outputs.get(c.id)?.stale,collapsed:!!c.collapsed}));
 let symbolicState=null;try{const snap=transformPacket(doc.session,ids);if(snap)symbolicState=JSON.stringify(snap)}catch{ /* source/result-only document is still valid */ }
 return {formatVersion:1,id:uuid,title:doc.title,cells,symbolicState,...(doc.metricDetails?{metricDetails:doc.metricDetails}:{})};
}
root.TensoriaPortable={isMacTW,importTW,exportTW,checksum,transformPacket};
})(globalThis);
