'use strict';
// LOCAL DEVELOPMENT ONLY. No GitHub Actions, DMG, or alteration of 0.50 installs.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const projectRoot=path.resolve(__dirname,'../..');
const archived=path.join(projectRoot,'development/macos-v0.50/v046lf-payload.tar.xz');
const restored=path.join(projectRoot,'development/macos-v0.46lf/build.cjs');
if(!fs.existsSync(restored)){
 if(!fs.existsSync(archived))throw Error('Frozen 0.50 native source payload missing: '+archived);
 const checksum=crypto.createHash('sha256').update(fs.readFileSync(archived)).digest('hex');
 if(checksum!=='5e3b347988b33613bdfaffc5e1685da485e5ce75f73c490ff210da83f7adf4cc')throw Error('Frozen native payload checksum mismatch; refusing to extract.');
 cp.execFileSync('tar',['-xJf',archived,'-C',projectRoot],{stdio:'inherit'});
 if(!fs.existsSync(restored))throw Error('Frozen native sources were not restored correctly.');
}
const previous=require('../macos-v0.51b/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(previous.to,to,{recursive:true});
function exact(file,oldText,newText,count=1){const current=fs.readFileSync(file,'utf8'),hits=current.split(oldText).length-1;
 if(hits!==count)throw Error('0.51c source mismatch ('+hits+' expected '+count+'): '+file+' / '+oldText.slice(0,65));
 fs.writeFileSync(file,current.replaceAll(oldText,newText));}
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
fs.copyFileSync(path.join(__dirname,'geometry-051c.js'),path.join(engine,'geometry-051c.js'));
exact(path.join(engine,'bridge.cjs'),"'algebra-051b','session'","'algebra-051b','geometry-051c','session'");
exact(path.join(to,'Tensoria.xcodeproj/project.pbxproj'),'MARKETING_VERSION = 0.51.1;','MARKETING_VERSION = 0.51.2;',2);
const swift=path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift');
for(const [oldText,newText] of [
 ['Ready · Tensoria v0.51b DEV','Ready · Tensoria v0.51c DEV'],
 ['Text("ver. 0.51b DEV")','Text("ver. 0.51c DEV")'],
 ['Tensoria version 0.51b development','Tensoria version 0.51c development']
])exact(swift,oldText,newText);
const dmg=path.join(to,'package-dmg.sh');
let sh=fs.readFileSync(dmg,'utf8').replaceAll('Tensoria-v0.51b-dev-${MACHINE}-unsigned.dmg','Tensoria-v0.51c-dev-${MACHINE}-unsigned.dmg').replaceAll("-volname 'Tensoria 0.51b DEV'","-volname 'Tensoria 0.51c DEV'");
fs.writeFileSync(dmg,sh);
console.log('PASS macOS v0.51c local project overlay: generic geometry mathematics; no DMG or signed application was produced.');
module.exports={to};
