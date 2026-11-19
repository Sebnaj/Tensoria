'use strict';
// Isolated v0.38 overlay on v0.37. Does not edit the baseline tree.
const fs=require('node:fs'),path=require('node:path');
const here=__dirname;
const {build:build037}=require('../macos-v0.37/build.cjs');
function build(source=path.resolve(here,'../../macos'),destination=path.join(here,'.preview')){
 const from=path.resolve(source),to=path.resolve(destination);
 if(from===to||to.startsWith(from+path.sep)||from.startsWith(to+path.sep))
  throw Error('Source and output must be separate.');
 // v0.37 build copies the original baseline into the v0.38 preview folder.
 build037(from,to);
 const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
 const text=fs.readFileSync(project,'utf8');
 const matches=text.match(/MARKETING_VERSION\s*=\s*0\.37\.0;/g)||[];
 if(matches.length!==2)throw Error('Unexpected inherited v0.37 Xcode version.');
 fs.writeFileSync(project,text.replace(/MARKETING_VERSION\s*=\s*0\.37\.0;/g,'MARKETING_VERSION = 0.38.0;'));
 const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
 fs.copyFileSync(path.join(here,'algebra-038.js'),path.join(engine,'algebra-038.js'));
 const bridge=path.join(engine,'bridge.cjs'),old=fs.readFileSync(bridge,'utf8');
 const marker="'gr-verification-037','session'";
 if(!old.includes(marker))throw Error('Unexpected v0.37 engine ordering.');
 fs.writeFileSync(bridge,old.replace(marker,"'gr-verification-037','algebra-038','session'"));
 fs.copyFileSync(path.join(here,'package-dmg.sh'),path.join(to,'package-dmg.sh'));
 fs.chmodSync(path.join(to,'package-dmg.sh'),0o755);
 return {from,to,bridge,engine,project};
}
if(require.main===module)console.log('Tensoria v0.38 isolated source: '+build().to);
module.exports={build};
