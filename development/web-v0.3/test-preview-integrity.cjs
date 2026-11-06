'use strict';
// Independent integrity audit: verifies the real baseline assets are copied byte-identically.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {build}=require('./build.cjs');
const source=path.resolve(__dirname,'../../web');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'tensoria-web-integrity-'));
const target=path.join(root,'preview');
function hash(filename){return crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex');}
function walk(dir,prefix=''){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const rel=path.join(prefix,entry.name),full=path.join(dir,entry.name);
  return entry.isDirectory()?walk(full,rel):[rel];
 });
}
try{
 build(source,target);
 const files=walk(path.join(source,'dist')).filter(x=>x!=='index.html');
 assert.ok(files.length>10,'Expected full baseline distribution');
 for(const rel of files){
  assert.equal(hash(path.join(source,'dist',rel)),hash(path.join(target,'dist',rel)),'Baseline asset changed: '+rel);
 }
 for(const file of ['v03-ui.js','v03-cell-navigator.js','v03-results.js','v03-science.js','v03-safety.js'])
  assert.equal(hash(path.join(__dirname,file)),hash(path.join(target,'dist',file)),'Overlay missing or modified: '+file);
 const html=fs.readFileSync(path.join(target,'dist','index.html'),'utf8');
 for(const file of ['v03-ui.css','v03-ui.js','v03-cell-navigator.js','v03-results.js','v03-science.js','v03-safety.js'])
  assert.ok(html.includes(file),'Missing preview reference: '+file);
 console.log('PASS checkpoint 06 actual baseline assets preserved ('+files.length+' files)');
}finally{fs.rmSync(root,{recursive:true,force:true});}
