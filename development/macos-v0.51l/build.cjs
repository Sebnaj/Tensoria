'use strict';
// v0.51l native overlay; preserves v0.51k and public stable 0.50.
const fs=require('node:fs'),path=require('node:path');
const {to:base}=require('../macos-v0.51k/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(base,to,{recursive:true});
const root=path.resolve(__dirname,'../..');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
fs.copyFileSync(path.join(root,'development/geometry-v0.51l-session/factor-051l-experimental.js'),path.join(engine,'factor-051l.js'));
function replace(file,a,b,count=1){
 const src=fs.readFileSync(file,'utf8'),n=src.split(a).length-1;
 if(n!==count)throw Error('0.51l build anchor mismatch '+n+'/'+count+': '+a);
 fs.writeFileSync(file,src.split(a).join(b));
}
replace(path.join(engine,'bridge.cjs'),"'factor-051k','session'","'factor-051k','factor-051l','session'");
const bridge=path.join(engine,'bridge.cjs');
let src=fs.readFileSync(bridge,'utf8');
const anchor="      session.layout(request.cells);\n      if(request.type==='runAll') session.reset();";
if(!src.includes(anchor))throw Error('v0.51l recovery anchor not found');
src=src.replace(anchor,`      session.layout(request.cells);
      // v0.51l: guard native process replacement without a valid metric snapshot.
      // Rebuild prerequisite cells only, never execute the requested curvature
      // cell twice. This also protects a fresh worker when the UI sent no snapshot.
      const repairPrefix = request.type==='runCell' && Number.isInteger(request.index) &&
        request.index>0 && !session.kernel.geometry &&
        request.cells.slice(0,request.index).some(c=>/\\b(?:metric|loadmetric)\\s*\\(/.test(c.source||''));
      const repairOutputs=[];
      if(repairPrefix){
        session.reset();
        for(let i=0;i<request.index;i++){
          if(request.cells[i]?.kind==='text')continue;
          try{repairOutputs.push({index:i,results:session.execute(i)});}
          catch(err){throw Error('Metric state recovery failed in prerequisite cell '+(i+1)+': '+err.message);}
        }
        if(!session.kernel.geometry)throw Error('Metric state recovery completed without an active metric.');
      }
      if(request.type==='runAll') session.reset();`);
const outAnchor="      const outputs=[];\n      const savedMetrics=[];";
if(!src.includes(outAnchor))throw Error('output anchor missing');
src=src.replace(outAnchor,"      const outputs=[...repairOutputs];\n      const savedMetrics=[];");
fs.writeFileSync(bridge,src);
const pbx=path.join(to,'Tensoria.xcodeproj/project.pbxproj');
replace(pbx,'MARKETING_VERSION = 0.51.11;','MARKETING_VERSION = 0.51.12;',2);
replace(pbx,'PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental.v051k;','PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac.experimental.v051l;',2);
const app=path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift');
replace(app,'Ready · Tensoria v0.51k DEV','Ready · Tensoria v0.51l DEV');
replace(app,'Text("ver. 0.51k DEV")','Text("ver. 0.51l DEV")');
replace(app,'Tensoria version 0.51k experimental development','Tensoria version 0.51l experimental development');
const pkg=path.join(to,'package-dmg.sh');
replace(pkg,'Tensoria-v0.51k-experimental-${MACHINE}-unsigned.dmg','Tensoria-v0.51l-experimental-${MACHINE}-unsigned.dmg');
replace(pkg,"-volname 'Tensoria 0.51k EXPERIMENTAL'","-volname 'Tensoria 0.51l EXPERIMENTAL'");
fs.writeFileSync(path.join(engine,'VERSION-051l.txt'),
 'Tensoria 0.51l EXPERIMENTAL. Persisted auxiliary derivative rules and bounded native metric-state recovery.\\n'+
 'Kerr Ricci(1,1) may still reach the 18000-character guard; not yet an algebraic success.\\n');
console.log('PASS isolated native Tensoria v0.51l preview; 0.51k and stable 0.50 unchanged.');
module.exports={to};
