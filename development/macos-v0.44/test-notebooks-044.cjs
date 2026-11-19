'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'notebooks');
const files=fs.readdirSync(root).filter(name=>name.endsWith('.tw')).sort();
assert.equal(files.length,10,'Expected master + nine dedicated GR notebooks');
const known=new Set(['minkowskicart','schwarzschild','flrwflat','kerr','vaidya','ltb','szekeresszafron','szekeresI','szekeresII']);
for(const filename of files){
 const p=path.join(root,filename),doc=JSON.parse(fs.readFileSync(p,'utf8'));
 assert.equal(doc.formatVersion,1,filename+': unsupported format');
 assert.ok(doc.title&&typeof doc.title==='string',filename+': missing title');
 assert.ok(doc.id&&typeof doc.id==='string',filename+': missing document UUID');
 assert.ok(Array.isArray(doc.cells)&&doc.cells.length>1&&doc.cells.length<=4096,filename+': bad cell array');
 assert.equal(new Set(doc.cells.map(c=>c.id)).size,doc.cells.length,filename+': duplicated cell UUIDs');
 let loads=0,restarts=0;
 doc.cells.forEach((cell,index)=>{
  assert.ok(cell.kind==='text'||cell.kind==='calculation',filename+': unknown cell kind');
  assert.ok(typeof cell.source==='string',filename+': missing source');
  assert.ok(Array.isArray(cell.results),filename+': results array missing');
  assert.equal(cell.error,null,filename+': delivery must not contain stale errors');
  assert.equal(cell.stale,false,filename+': deliver fresh, unexecuted cells');
  if(cell.source==='restart();')restarts++;
  const m=cell.source.match(/^loadmetric\(([a-zA-Z][a-zA-Z0-9]*)\);$/);
  if(m){
   loads++;
   assert.ok(known.has(m[1]),filename+': unknown preset');
   assert.ok(index>0&&doc.cells[index-1].source==='restart();',filename+': restart() is not immediately before '+m[1]);
   assert.ok(index+1<doc.cells.length&&doc.cells[index+1].source==='fieldcomponents(g);',filename+': missing 4x4 matrix audit after '+m[1]);
  }
 });
 const master=filename.includes('MAESTRO');
 assert.equal(loads,master?6:1,filename+': unexpected loadmetric count');
 assert.equal(restarts,loads,filename+': extra or missing restarts');
 console.log('PASS '+filename+': '+loads+' model(s), '+restarts+' restart(s)');
}
console.log('PASS v0.44: all delivered native .tw worksheets have valid structure and immediate restart before each metric load.');
