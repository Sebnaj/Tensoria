'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'dist/portable.js'),'utf8'));
const tw=JSON.parse(fs.readFileSync(path.join(__dirname,'samples/Schwarzschild.tw'),'utf8'));
assert.equal(TensoriaPortable.isMacTW(tw),true);
const doc=TensoriaPortable.importTW(tw);
assert.equal(doc.cells.length,tw.cells.length);
assert.match(doc.cells[0].source,/metric/);
const exported=TensoriaPortable.exportTW(doc,new Map());
assert.equal(exported.cells.length,doc.cells.length);
assert.equal(exported.cells[0].id,tw.cells[0].id.toUpperCase());
assert.deepEqual(TensoriaPortable.importTW(exported).cells.map(c=>c.source),doc.cells.map(c=>c.source));
// Snapshot ID transformation is checksum-preserving for packet round trips.
const id='1234567890abcdef1234567890abcdef';
const fake={format:'tensor-session',version:1,engine:'1',data:{cells:[{id}],records:{$type:'Map',values:[[id,{deps:{$type:'Set',values:[id]}}]]}}};fake.checksum=TensoriaPortable.checksum(JSON.stringify(fake.data));
const remapped=TensoriaPortable.transformPacket(fake,new Map([[id,'12345678-90AB-CDEF-1234-567890ABCDEF']]));
assert.equal(remapped.checksum,TensoriaPortable.checksum(JSON.stringify(remapped.data)));
assert.equal(remapped.data.cells[0].id,'12345678-90AB-CDEF-1234-567890ABCDEF');
console.log('PASS macOS .tw source and session packet translation');
