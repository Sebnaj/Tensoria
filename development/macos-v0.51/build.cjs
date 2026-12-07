'use strict';
// Local-only macOS 0.51 development overlay, never touches the 0.50 sources/DMG.
// Rehydrate the exact frozen 0.46LF source used for 0.50 and reuse the 0.50 builder.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const payload=path.join(root,'development/macos-v0.50/v046lf-payload.tar.xz');
const source=path.join(root,'development/macos-v0.46lf/build.cjs');
if(!fs.existsSync(source)){
 if(!fs.existsSync(payload))throw Error('Missing verified v0.46LF payload. Restore development/macos-v0.50/v046lf-payload.tar.xz from the frozen macOS 0.50 release branch.');
 const hash=crypto.createHash('sha256').update(fs.readFileSync(payload)).digest('hex');
 if(hash!=='5e3b347988b33613bdfaffc5e1685da485e5ce75f73c490ff210da83f7adf4cc')throw Error('Unexpected 0.46LF payload checksum; refusing to build.');
 cp.execFileSync('tar',['-xJf',payload,'-C',root],{stdio:'inherit'});
 if(!fs.existsSync(source))throw Error('0.46LF payload did not restore the required build script.');
}
const previous=require('../macos-v0.50/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(previous.to,to,{recursive:true});
function replaceExact(file,from,into){const s=fs.readFileSync(file,'utf8');if(s.split(from).length!==2)throw Error('Expected exactly one macOS 0.50 marker in '+file+': '+from);fs.writeFileSync(file,s.replace(from,into));}
const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
fs.copyFileSync(path.join(__dirname,'algebra-051.js'),path.join(engine,'algebra-051.js'));
const bridge=path.join(engine,'bridge.cjs');
replaceExact(bridge,"'session'","'algebra-051','session'");
const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
let pbx=fs.readFileSync(project,'utf8');const count=pbx.split('MARKETING_VERSION = 0.50.0;').length-1;if(count!==2)throw Error('Expected two v0.50 project version markers.');pbx=pbx.replaceAll('MARKETING_VERSION = 0.50.0;','MARKETING_VERSION = 0.51.0;');fs.writeFileSync(project,pbx);
const swift=path.join(to,'TensorWorksheetMac','TensorWorksheetMacApp.swift');
replaceExact(swift,'Ready · Tensoria v0.50','Ready · Tensoria v0.51 DEV');
replaceExact(swift,'Text("ver. 0.50")','Text("ver. 0.51 DEV")');
replaceExact(swift,'Tensoria version 0.50','Tensoria version 0.51 development');
// A locally built 0.51 image must not overwrite the user's approved 0.50 DMG.
const dmg=path.join(to,'package-dmg.sh');let sh=fs.readFileSync(dmg,'utf8');sh=sh.replaceAll('Tensoria-v0.50-${MACHINE}-unsigned.dmg','Tensoria-v0.51-dev-${MACHINE}-unsigned.dmg').replaceAll("-volname 'Tensoria 0.50'","-volname 'Tensoria 0.51 DEV'");fs.writeFileSync(dmg,sh);
console.log('PASS local 0.51 preview source generated at '+to);
module.exports={to};
