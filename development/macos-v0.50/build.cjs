'use strict';
// Release-only packaging layer over the verified v0.46LF source tree.
// Intentionally does not modify the math engine, its presets, or notebook serialization.
const fs=require('node:fs');
const path=require('node:path');
const previous=require('../macos-v0.46lf/build.cjs');
const to=path.join(__dirname,'.preview');
if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(previous.to,to,{recursive:true});
function exact(source,from,toText,expected,label){
  const count=source.split(from).length-1;
  if(count!==expected)throw Error(`v0.50 ${label}: expected ${expected} occurrences; found ${count}. Refusing to package altered code.`);
  return source.split(from).join(toText);
}
const proj=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
let pbx=fs.readFileSync(proj,'utf8');
for(const [from,toText,label] of [
  ['MARKETING_VERSION = 0.46.15;','MARKETING_VERSION = 0.50.0;','app version'],
  ['PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.v046lf;','PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac;','stable bundle identifier'],
  ['PRODUCT_NAME = Tensoria-046lf;','PRODUCT_NAME = Tensoria;','app filename'],
  ['INFOPLIST_KEY_CFBundleDisplayName = "Tensoria 0.46LF";','INFOPLIST_KEY_CFBundleDisplayName = Tensoria;','display name']
])pbx=exact(pbx,from,toText,2,label);
fs.writeFileSync(proj,pbx);
const swiftFile=path.join(to,'TensorWorksheetMac','TensorWorksheetMacApp.swift');
let swift=fs.readFileSync(swiftFile,'utf8');
swift=exact(swift,'Ready · Tensoria v0.46LF','Ready · Tensoria v0.50',1,'status version');
swift=exact(swift,'Text("ver. 0.46LF")','Text("ver. 0.50")',1,'visible version marker');
swift=exact(swift,'Tensoria version 0.46LF','Tensoria version 0.50',1,'version tooltip');
if(!swift.includes('Text("ver. 0.50")') || !swift.includes('private static func inlineText046LF(') ||
   !swift.includes('private func loadCheckpointsAfterClose046LF('))
  throw Error('v0.50 cannot verify essential v0.46LF UI features.');
fs.writeFileSync(swiftFile,swift);
const pkg=path.join(to,'package-dmg.sh');
let sh=fs.readFileSync(pkg,'utf8');
sh=exact(sh,'Tensoria-v0.46e-${MACHINE}-unsigned.dmg','Tensoria-v0.50-${MACHINE}-unsigned.dmg',1,'DMG filename');
sh=exact(sh,"-volname 'Tensoria 0.46'","-volname 'Tensoria 0.50'",1,'DMG volume name');
fs.writeFileSync(pkg,sh);
console.log('PASS: v0.50 distribution packaging on EXACT v0.46LF baseline; mathematical engine unchanged.');
module.exports={to};