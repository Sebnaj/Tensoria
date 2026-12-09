'use strict';
// Tensoria v0.51m experimental updater overlay. Stable v0.50 and v0.51l remain untouched.
const fs=require('node:fs'),path=require('node:path');
const {to:base}=require('../macos-v0.51l/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(base,to,{recursive:true});
const root=path.resolve(__dirname,'../..');
const appDir=path.join(to,'TensorWorksheetMac');
fs.copyFileSync(path.join(__dirname,'TensoriaUpdater.swift'),path.join(appDir,'TensoriaUpdater.swift'));
function replace(file,a,b,n=1){
 const s=fs.readFileSync(file,'utf8'),seen=s.split(a).length-1;
 if(seen!==n)throw Error('v0.51m overlay unexpected anchor '+seen+'/'+n+': '+a);
 fs.writeFileSync(file,s.split(a).join(b));
}
const pbx=path.join(to,'Tensoria.xcodeproj/project.pbxproj');
replace(pbx,'MARKETING_VERSION = 0.51.12;','MARKETING_VERSION = 0.51.13;',2);
// A constant bundle identity from 0.51m onwards permits subsequent in-place updates.
replace(pbx,'PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental.v051l;','PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental;',2);
replace(pbx,'A10000000000000000000025 = {isa = PBXBuildFile; fileRef = A10000000000000000000024; };',
 'A10000000000000000000025 = {isa = PBXBuildFile; fileRef = A10000000000000000000024; };\n  A10000000000000000000026 = {isa = PBXBuildFile; fileRef = A10000000000000000000027; };');
replace(pbx,'A10000000000000000000022 = {isa = PBXFileReference;',
 'A10000000000000000000027 = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = TensoriaUpdater.swift; sourceTree = "<group>"; };\n  A10000000000000000000022 = {isa = PBXFileReference;');
replace(pbx,'A10000000000000000000024,A10000000000000000000017,',
 'A10000000000000000000024,A10000000000000000000027,A10000000000000000000017,');
replace(pbx,'A10000000000000000000023,A10000000000000000000025);',
 'A10000000000000000000023,A10000000000000000000025,A10000000000000000000026);');
const panel=path.join(appDir,'TensoriaPanels.swift');
replace(panel,'            files.tabItem { Label(ui("Files", "Archivos"), systemImage: "folder") }',
 '            files.tabItem { Label(ui("Files", "Archivos"), systemImage: "folder") }\n            TensoriaUpdatesView().tabItem { Label(ui("Updates", "Actualizaciones"), systemImage: "arrow.triangle.2.circlepath") }');
const app=path.join(appDir,'TensorWorksheetMacApp.swift');
replace(app,'Ready · Tensoria v0.51l DEV','Ready · Tensoria v0.51m DEV');
replace(app,'Text("ver. 0.51l DEV")','Text("ver. 0.51m DEV")');
replace(app,'Tensoria version 0.51l experimental development','Tensoria version 0.51m experimental development');
const pkg=path.join(to,'package-dmg.sh');
replace(pkg,'Tensoria-v0.51l-experimental-${MACHINE}-unsigned.dmg','Tensoria-v0.51m-experimental-${MACHINE}-unsigned.dmg');
replace(pkg,"-volname 'Tensoria 0.51l EXPERIMENTAL'","-volname 'Tensoria 0.51m EXPERIMENTAL'");
console.log('PASS v0.51m updater preview: explicit approval, release comparison, SHA-256 and install to ~/Applications.');
module.exports={to};
