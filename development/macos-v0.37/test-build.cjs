'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {build}=require('./build.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tensoria-mac-v037-'));
try{
 const source=path.join(tmp,'macos'),dest=path.join(tmp,'preview'),xcode=path.join(source,'Tensoria.xcodeproj');
 fs.mkdirSync(xcode,{recursive:true});fs.mkdirSync(path.join(source,'TensorWorksheetMac','Resources','Engine'),{recursive:true});
 fs.writeFileSync(path.join(source,'TensorWorksheetMac','Resources','Engine','bridge.cjs'),"for (const file of ['gr-dynamics-036','session']) require(file);");
 const before='MARKETING_VERSION = 0.33.0;\nMARKETING_VERSION = 0.33.0;';
 fs.writeFileSync(path.join(xcode,'project.pbxproj'),before);
 fs.writeFileSync(path.join(source,'TensorWorksheetMac','Source.swift'),'// unchanged');
 build(source,dest);
 assert.equal(fs.readFileSync(path.join(xcode,'project.pbxproj'),'utf8'),before);
 assert.equal(fs.readFileSync(path.join(dest,'Tensoria.xcodeproj','project.pbxproj'),'utf8').match(/0\.37\.0/g).length,2);
 assert.equal(fs.readFileSync(path.join(dest,'TensorWorksheetMac','Source.swift'),'utf8'),'// unchanged');
 assert.match(fs.readFileSync(path.join(dest,'TensorWorksheetMac','Resources','Engine','bridge.cjs'),'utf8'),/gr-verification-037/);
 assert.ok(fs.existsSync(path.join(dest,'TensorWorksheetMac','Resources','Engine','gr-verification-037.js')));
 assert.throws(()=>build(source,source),/disjoint/);
 assert.throws(()=>build(source,path.join(source,'nested')),/disjoint/);
 console.log('PASS v0.37 preview isolation and versioning');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
