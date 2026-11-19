'use strict';
// v0.44: isolated scientific-validation release atop the v0.43 source.
// This file only generates a LOCAL Xcode project and never calls GitHub.
const fs=require('node:fs'),path=require('node:path');
const previous=require('../macos-v0.43/build.cjs');
const to=path.join(__dirname,'.preview');
if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(previous.to,to,{recursive:true});
const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
let pbx=fs.readFileSync(project,'utf8');
if(pbx.split('MARKETING_VERSION = 0.43.0;').length!==3)throw Error('v0.44 cannot find the expected v0.43 Xcode project version.');
pbx=pbx.split('MARKETING_VERSION = 0.43.0;').join('MARKETING_VERSION = 0.44.0;');
fs.writeFileSync(project,pbx);
const pkg=path.join(to,'package-dmg.sh');
let script=fs.readFileSync(pkg,'utf8');
const prevName='Tensoria-v0.43-'+'$'+'{MACHINE}-unsigned.dmg';
const nextName='Tensoria-v0.44-'+'$'+'{MACHINE}-unsigned.dmg';
if(script.split(prevName).length!==2)throw Error('v0.44 could not find expected package name.');
script=script.replace(prevName,nextName);
if(script.includes("Tensoria 0.43'"))script=script.replace("Tensoria 0.43'","Tensoria 0.44'");
fs.writeFileSync(pkg,script);
console.log('Tensoria v0.44 local Xcode project is ready: '+to);
module.exports={to,engine,project};
