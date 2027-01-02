'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const explorer=require('./v03-results.js');
const items=explorer.indexResults([
 {label:'Schwarzschild',source:'loadmetric(schwarzschild)',results:[{text:'48 M² / r⁶'},{text:'0'}]},
 {label:'Scalar',source:'scalar();',stale:true,results:[{text:'R = 0'}]},
 {label:'Unrun',source:'x=1'}
]);
assert.equal(items.length,3);
assert.equal(items[0].cell,1);
assert.equal(items[1].result,1);
assert.equal(items[2].stale,true);
assert.equal(explorer.queryResults(items,'schwarzschild').length,2);
assert.equal(explorer.queryResults(items,'SCALAR')[0].cell,2);
assert.equal(explorer.queryResults(items,'r⁶').length,1);
assert.equal(explorer.queryResults(items,'nonexistent').length,0);
assert.equal(explorer.queryResults(items,'',1).length,1);
assert.equal(explorer.indexResults([{label:'A',results:Array(150).fill({text:'x'})}]).length,100);
assert.equal(explorer.indexResults(Array(100).fill({results:Array(100).fill({text:'x'})})).length,5000);
const script=fs.readFileSync(path.join(__dirname,'v03-results.js'),'utf8');
new vm.Script(script);
assert.ok(!script.includes('innerHTML'));
assert.ok(!script.includes('eval('));
console.log('PASS Web v0.3 checkpoint 03 result indexing, search and limits');