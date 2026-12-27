// Create a separate Xcode preview from the experimental updater overlay.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {to:base}=require('../macos-v0.51m-updater/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(base,to,{recursive:true});
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
function edit(file,a,b){
 const p=path.join(to,file),src=fs.readFileSync(p,'utf8');
 if(!src.includes(a))throw Error('Missing build anchor: '+a);
 fs.writeFileSync(p,src.replaceAll(a,b));
}
const last=path.join(engine,'factor-051l.js');
if(!fs.readFileSync(path.join(engine,'bridge.cjs'),'utf8').includes("'factor-051l','session'"))throw Error('Unexpected native module order');
// Preserve the Xcode resources list by bundling the shared module in its last geometry file.
fs.appendFileSync(last,'\n;\n'+fs.readFileSync(path.resolve(__dirname,'../../web/dist/exact-052.js'),'utf8'));
edit('Tensoria.xcodeproj/project.pbxproj','MARKETING_VERSION = 0.51.13;','MARKETING_VERSION = 0.52.0;');
edit('TensorWorksheetMac/TensorWorksheetMacApp.swift','0.51m DEV','0.52 DEV');
edit('TensorWorksheetMac/TensorWorksheetMacApp.swift','0.51m experimental development','0.52 experimental development');
require('node:child_process').execFileSync(process.execPath,['--check',last]);
console.log('0.52 Xcode: '+path.join(to,'Tensoria.xcodeproj'));
module.exports={to};
