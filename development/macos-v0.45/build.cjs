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
// v0.45 targeted optimization: indexed riemann(a,b,c,d) must not materialize
// every component (4^4=256 in 4D) before returning a single component.
// Keep full riemann() and Weyl behavior unchanged; preserve the safety limits.
const curvatureFile=path.join(engine,'curvature.js');
let curvature=fs.readFileSync(curvatureFile,'utf8');
const eager="const t=this.curvatureTensor(a.name==='riemann'?'Riemann':'Weyl');if(!a.args.length)return t.data;const ix=a.args.map(x=>Number(this.scalar(this.eval(x)))-1);if(ix.length!==4||ix.some(x=>!Number.isInteger(x)||x<0||x>=this.dimension))throw Error('Use '+a.name+'(i,j,k,l), with indices 1 to dim.');return this.at(t.data,ix);";
const lazy="if(!a.args.length)return this.curvatureTensor(a.name==='riemann'?'Riemann':'Weyl').data;const ix=a.args.map(x=>Number(this.scalar(this.eval(x)))-1);if(ix.length!==4||ix.some(x=>!Number.isInteger(x)||x<0||x>=this.dimension))throw Error('Use '+a.name+'(i,j,k,l), with indices 1 to dim.');if(a.name==='riemann')return this.riemann(...ix);const t=this.curvatureTensor('Weyl');return this.at(t.data,ix);";
if(curvature.split(eager).length!==2)throw Error('Expected v0.44 Riemann dispatch not found; refusing unsafe patch.');
curvature=curvature.replace(eager,lazy);
fs.writeFileSync(curvatureFile,curvature);
console.log('Tensoria v0.45 project prepared LOCALLY: '+to);
module.exports={to,engine,project};
