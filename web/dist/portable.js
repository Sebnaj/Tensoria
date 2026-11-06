/* Native .tw (Swift Codable) source and compatible engine snapshot interchange. */
(function(root){
'use strict';
const isMacTW=d=>d&&d.formatVersion===1&&Array.isArray(d.cells)&&d.cells.every(c=>typeof c.id==='string'&&typeof c.source==='string');
const uuidFromHex=id=>{const hex=id.replace(/-/g,'').toLowerCase();if(!/^[0-9a-f]{32}$/.test(hex))throw Error('Invalid worksheet cell ID for .tw export.');return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-').toUpperCase()};
const checksum=text=>{let n=2166136261;for(let i=0;i<text.length;i++){n^=text.charCodeAt(i);n=Math.imul(n,16777619);}return(n>>>0).toString(16)};
function transformPacket(packet,ids){if(!packet||packet.format!=='tensor-session')return null;
 // Engine snapshots embed cell IDs as map keys and dependency values.
 function walk(x){if(typeof x==='string')return ids.get(x)||x;if(Array.isArray(x))return x.map(walk);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[ids.get(k)||k,walk(v)]));return x;}
 const out=structuredClone(packet);out.data=walk(out.data);out.checksum=checksum(JSON.stringify(out.data));return out;
}
function importTW(d){if(!isMacTW(d))throw Error('Not a Tensoria .tw file.');
 const cells=d.cells.map(c=>({id:c.id,label:c.kind==='text'?'Markdown':'Calculation',kind:c.kind==='text'?'text':'calculation',source:c.source,collapsed:!!c.collapsed}));
 const doc={title:d.title||'Imported Tensoria',cells,compact:true};
 if(d.symbolicState){try{doc.session=JSON.parse(d.symbolicState)}catch{ /* source is preserved; run all */ }}
 return doc;
}
function exportTW(doc,outputs){const ids=new Map(doc.cells.map(c=>[c.id,uuidFromHex(c.id)]));const uuid=crypto.randomUUID().toUpperCase();
 const cells=doc.cells.map(c=>({id:ids.get(c.id),source:c.source,kind:c.kind==='text'?'text':'calculation',results:(outputs.get(c.id)?.results||[]).map(r=>({id:crypto.randomUUID().toUpperCase(),input:r.input||c.source,value:r.value||'',latex:r.latex||'',assignment:r.assignment||null,milliseconds:Number(r.ms)||0,conditions:(r.conditions||[]).map(x=>x.text||String(x))})),error:outputs.get(c.id)?.error||null,stale:!!outputs.get(c.id)?.stale,collapsed:!!c.collapsed}));
 let symbolicState=null;try{const snap=transformPacket(doc.session,ids);if(snap)symbolicState=JSON.stringify(snap)}catch{ /* leave a source-only worksheet */ }
 return {formatVersion:1,id:uuid,title:doc.title,cells,symbolicState};
}
root.TensoriaPortable={isMacTW,importTW,exportTW,checksum,transformPacket};
})(globalThis);
