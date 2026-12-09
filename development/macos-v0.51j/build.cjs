'use strict';
// Isolated v0.51j experimental native preview; older installs untouched.
const fs=require('node:fs'),path=require('node:path');
const {to:baseline}=require('../macos-v0.51c/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(baseline,to,{recursive:true});
function replace(file,before,after,count=1){
 const current=fs.readFileSync(file,'utf8'),n=current.split(before).length-1;
 if(n!==count)throw Error('0.51j unexpected source anchor '+n+'/'+count+': '+file+' '+before.slice(0,90));
 fs.writeFileSync(file,current.split(before).join(after));
}
const root=path.resolve(__dirname,'../..');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
const modules=[
 ['dependency-051i.js','development/geometry-v0.51i-deps/dependency-051i-experimental.js'],
 ['canonical-051j.js','development/geometry-v0.51j-canonical/canonical-051j-experimental.js']
];
for(const [name,source] of modules)fs.copyFileSync(path.join(root,source),path.join(engine,name));
replace(path.join(engine,'bridge.cjs'),
 "'geometry-051c','session'",
 "'geometry-051c','dependency-051i','canonical-051j','session'");
const pbx=path.join(to,'Tensoria.xcodeproj/project.pbxproj');
replace(pbx,'MARKETING_VERSION = 0.51.2;','MARKETING_VERSION = 0.51.10;',2);
replace(pbx,'PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac;',
 'PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental.v051j;',2);
const swift=path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift');
for(const [oldText,newText] of [
 ['Ready · Tensoria v0.51c DEV','Ready · Tensoria v0.51j DEV'],
 ['Text("ver. 0.51c DEV")','Text("ver. 0.51j DEV")'],
 ['Tensoria version 0.51c development','Tensoria version 0.51j experimental development']
])replace(swift,oldText,newText);
const pkg=path.join(to,'package-dmg.sh');
replace(pkg,'Tensoria-v0.51c-dev-${MACHINE}-unsigned.dmg',
 'Tensoria-v0.51j-experimental-${MACHINE}-unsigned.dmg');
replace(pkg,"-volname 'Tensoria 0.51c DEV'","-volname 'Tensoria 0.51j EXPERIMENTAL'");
fs.writeFileSync(path.join(engine,'VERSION-051j.txt'),
 'Tensoria macOS 0.51j EXPERIMENTAL\n'+
 'Includes geometry 0.51c, dependency manager 0.51i, canonical 0.51j.\n'+
 'Opt in: geometry_mode051j(on);\n'+
 'Kerr Ricci and full scalar are NOT yet certified in this prototype.\n');
console.log('PASS macOS v0.51j experimental preview with separate bundle identity.');
module.exports={to};
