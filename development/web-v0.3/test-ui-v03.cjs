'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {build}=require('./build.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tensoria-v03-test-'));
try{
 const src=path.join(tmp,'source'),dist=path.join(src,'dist'),out=path.join(tmp,'preview');
 fs.mkdirSync(dist,{recursive:true});
 const original='<!doctype html><html><head><title>Tensoria Web — macOS v0.36 engine</title></head><body><span>WEB · 0.2</span></body></html>';
 fs.writeFileSync(path.join(dist,'index.html'),original);
 fs.writeFileSync(path.join(src,'server.cjs'),'// baseline server');
 fs.writeFileSync(path.join(dist,'kernel.js'),'// immutable baseline mathematical engine');
 const result=build(src,out);
 const preview=fs.readFileSync(path.join(result.dist,'index.html'),'utf8');
 assert.match(preview,/v03-ui.css/);assert.match(preview,/v03-ui.js/);assert.match(preview,/v03-cell-navigator.js/);assert.match(preview,/v03-results.js/);assert.match(preview,/v03-science.js/);assert.match(preview,/v03-safety.js/);
 assert.match(preview,/WEB · 0.3 PREVIEW/);
 assert.equal(fs.readFileSync(path.join(dist,'index.html'),'utf8'),original,'baseline HTML must remain untouched');
 assert.equal(fs.readFileSync(path.join(dist,'kernel.js'),'utf8'),fs.readFileSync(path.join(result.dist,'kernel.js'),'utf8'),'mathematical engine must be byte-for-byte identical');
 assert.ok(fs.statSync(path.join(result.dist,'v03-ui.css')).size>1000);
 assert.ok(fs.statSync(path.join(result.dist,'v03-ui.js')).size>1000);
 assert.ok(fs.statSync(path.join(result.dist,'v03-cell-navigator.js')).size>1000);
 assert.ok(fs.statSync(path.join(result.dist,'v03-results.js')).size>1000);
 assert.ok(fs.statSync(path.join(result.dist,'v03-science.js')).size>1000);
 assert.ok(fs.statSync(path.join(result.dist,'v03-safety.js')).size>1000);
 assert.throws(()=>build(src,path.join(src,'nested')),/separate directories/);
 assert.throws(()=>build(src,src),/separate directories/);
 console.log('PASS v0.3 isolated preview build and immutable baseline');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
