'use strict';
// Isolated Tensoria v0.51k packaging overlay; stable and 0.51j unchanged.
const fs=require('node:fs'),path=require('node:path');
const {to:base}=require('../macos-v0.51j/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(base,to,{recursive:true});
const root=path.resolve(__dirname,'../..');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
fs.copyFileSync(path.join(root,'development/geometry-v0.51k-factors/factor-051k-experimental.js'),path.join(engine,'factor-051k.js'));
function replace(file,a,b,count=1){
 const src=fs.readFileSync(file,'utf8'),n=src.split(a).length-1;
 if(n!==count)throw Error('Unexpected v0.51k build anchor '+n+'/'+count+': '+file+' '+a);
 fs.writeFileSync(file,src.split(a).join(b));
}
replace(path.join(engine,'bridge.cjs'),"'canonical-051j','session'","'canonical-051j','factor-051k','session'");
const pbx=path.join(to,'Tensoria.xcodeproj/project.pbxproj');
replace(pbx,'MARKETING_VERSION = 0.51.10;','MARKETING_VERSION = 0.51.11;',2);
replace(pbx,'PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental.v051j;','PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental.v051k;',2);
const app=path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift');
replace(app,'Ready · Tensoria v0.51j DEV','Ready · Tensoria v0.51k DEV');
replace(app,'Text("ver. 0.51j DEV")','Text("ver. 0.51k DEV")');
replace(app,'Tensoria version 0.51j experimental development','Tensoria version 0.51k experimental development');
const pkg=path.join(to,'package-dmg.sh');
replace(pkg,'Tensoria-v0.51j-experimental-${MACHINE}-unsigned.dmg','Tensoria-v0.51k-experimental-${MACHINE}-unsigned.dmg');
replace(pkg,"-volname 'Tensoria 0.51j EXPERIMENTAL'","-volname 'Tensoria 0.51k EXPERIMENTAL'");
fs.writeFileSync(path.join(engine,'VERSION-051k.txt'),
 'Tensoria 0.51k EXPERIMENTAL. General bounded factor sharing and opt-in auxiliary derivative identities.\n'+
 'Enable with geometry_mode051k(on); then geometry_definitions051k([eqS,eqDD]).\n'+
 'Kerr Ricci(1,1) still exceeds the 18000-character guard. Do not interpret the error as a Ricci result.\n');
console.log('PASS isolated native Tensoria v0.51k preview with unique app identity.');
module.exports={to};
