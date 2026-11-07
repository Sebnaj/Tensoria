'use strict';
// v0.45 validation checkpoint; inherit all prior source and patches unchanged.
const fs=require('node:fs'),path=require('node:path');
const previous=require('../macos-v0.44/build.cjs');
const to=path.join(__dirname,'.preview');
if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(previous.to,to,{recursive:true});
const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
let pbx=fs.readFileSync(project,'utf8');
if(pbx.split('MARKETING_VERSION = 0.44.0;').length!==3)
 throw Error('Unexpected Xcode project: v0.44 source was not generated as expected.');
pbx=pbx.split('MARKETING_VERSION = 0.44.0;').join('MARKETING_VERSION = 0.45.0;');
fs.writeFileSync(project,pbx);
const pkg=path.join(to,'package-dmg.sh');
let script=fs.readFileSync(pkg,'utf8');
const prev='Tensoria-v0.44-'+'$'+'{MACHINE}-unsigned.dmg';
const next='Tensoria-v0.45-'+'$'+'{MACHINE}-unsigned.dmg';
if(script.split(prev).length!==2)throw Error('Unexpected local package script in v0.44.');
script=script.replace(prev,next);
if(script.includes("Tensoria 0.44'"))script=script.replace("Tensoria 0.44'","Tensoria 0.45'");
fs.writeFileSync(pkg,script);
console.log('Tensoria v0.45 project prepared LOCALLY: '+to);
module.exports={to,engine,project};
