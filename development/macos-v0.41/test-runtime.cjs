'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/bridge.cjs');

const fs=require('node:fs');
// Source-level regression for the native tab-close crash in macOS 27.
// The actual NSTextView lifecycle still requires manual GUI acceptance.
const swiftPreview=fs.readFileSync(path.join(__dirname,'.preview/TensorWorksheetMac/TensorWorksheetMacApp.swift'),'utf8');
const editorBegin=swiftPreview.indexOf('private struct SyntaxEditor: NSViewRepresentable {');
const editorEnd=swiftPreview.indexOf('// AppKit line-number gutter.',editorBegin);
assert.ok(editorBegin>=0&&editorEnd>editorBegin,'Could not inspect native editor');
const editor041=swiftPreview.slice(editorBegin,editorEnd);
assert.ok(editor041.includes('let previous = view.selectedRange()'),'The native editor must capture its prior selection');
assert.ok(editor041.includes('previous.location == NSNotFound'),'The native editor must handle NSNotFound');
assert.ok(editor041.includes('let utf16Length = (text as NSString).length'),'The selection must use UTF-16 lengths');
assert.ok(editor041.includes('view.setSelectedRange(NSRange(location: insertion, length: count))'),'The native editor must keep a valid nonempty selection array');
assert.ok(!editor041.includes('view.selectedRanges = selection.filter'),'Unsafe selection filtering would crash on empty input');
function clampEditorSelection041(location,selectionLength,utf16Length) {
 const insertion=location===Number.MAX_SAFE_INTEGER?utf16Length:Math.min(Math.max(0,location),utf16Length);
 return {location:insertion,length:Math.min(Math.max(0,selectionLength),utf16Length-insertion)};
}
assert.deepEqual(clampEditorSelection041(20,1,0),{location:0,length:0},'Closing a populated tab');
assert.deepEqual(clampEditorSelection041(5,20,3),{location:3,length:0},'Shortened input');
assert.deepEqual(clampEditorSelection041(1,2,5),{location:1,length:2},'Retained selection');
assert.deepEqual(clampEditorSelection041(Number.MAX_SAFE_INTEGER,0,4),{location:4,length:0},'NSNotFound');
assert.deepEqual(clampEditorSelection041(100,0,2),{location:2,length:0},'Out-of-range insertion');

function run(source){return new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[bridge],{stdio:['pipe','pipe','pipe']});
 let buf='',stderr='',done=false;
 const timeout=setTimeout(()=>finish(Error('Runtime timeout: '+stderr)),60000);
 function finish(e,r){if(done)return;done=true;clearTimeout(timeout);child.kill();e?reject(e):resolve(r);}
 child.on('error',finish);child.stderr.on('data',x=>stderr+=x);
 child.stdout.on('data',x=>{buf+=x;while(buf.includes('\n')){const end=buf.indexOf('\n'),line=buf.slice(0,end);buf=buf.slice(end+1);let msg;try{msg=JSON.parse(line);}catch(e){return finish(e);}if(msg.type==='fatal')return finish(Error(msg.error));if(msg.type==='ready')child.stdin.write(JSON.stringify({id:'v041',type:'runAll',cells:[{id:'c0',kind:'calculation',source}]})+'\n');if(msg.id==='v041')return finish(null,msg);}});
});}
async function ok(s){const r=await run(s);assert.equal(r.halted,false,s+': '+JSON.stringify(r.outputs));return r;}
async function result(s){
 const packet=await ok(s);
 const value=packet.outputs[0]?.results?.at(-1)?.value;
 assert.equal(typeof value,'string','Expected a printable result for '+s);
 return value;
}
async function bad(s){const r=await run(s);assert.equal(r.halted,true,s);return r;}
(async()=>{
 await ok('fieldresiduals([x+y=3,x-y=1])');
 await ok('independenteqs([x=1,x=1,x-x=0,y=2])');
 await ok('pdesubstitute(diff(f(t),t)+2,[diff(f(t),t)=3])');
 await ok('pdeprolong(diff(f(t),t)=t,t,2)');
 await ok('pdecompatibility(diff(f(t,x),t)=x,diff(f(t,x),x)=t,t,x)');
 await bad('pdecompatibility(diff(f(t,x),t)=x,diff(g(t,x),x)=t,t,x)');
 await ok('fieldreduce([diff(f(t),t)=3,diff(f(t),t)=3],[diff(f(t),t)=3])');
 await bad('pdeprolong(diff(f(t),t)=t,t,5)');
 await bad('pdesubstitute(x,[x=3])');
 await bad('independenteqs([x=1,2])');
 assert.equal(await result('pdesubstitute(diff(f(t,x),t,x),pdeprolongrules([diff(f(t,x),t)=x],[x]))'),'1');
 assert.equal(await result('pdecheck(diff(f(t,x),t)=x,diff(f(t,x),x)=t,t,x)'),'Mixed-partial compatibility verified: 0 = 0.');
 await bad('pdecheck(diff(f(t,x),t)=x,diff(f(t,x),x)=2*t,t,x)');
 await bad('pdesubstitute(diff(f(t),t),[diff(f(t),t)=diff(g(t),t),diff(g(t),t)=diff(f(t),t)])');
 await bad('pdesubstitute(diff(f(t),t),[diff(f(t),t)=1,diff(f(t),t)=2])');
 assert.equal(await result('fieldreduce([diff(f(t,x),t,x)=1],pdeprolongrules([diff(f(t,x),t)=x],[x]))'),'[]');
 const minkowski=await ok('loadmetric(minkowskicart);fieldcomponents(g)');
 const minkowskiResult=minkowski.outputs[0].results.at(-1);
 assert.equal(minkowskiResult.value,'[[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]','Minkowski metric must retain 4x4 row/column structure.');
 assert.ok(minkowskiResult.latex.includes('\\begin{pmatrix}'), 'Native TeX must display rank-2 tensors as matrices.');
 assert.ok(minkowskiResult.latex.includes('\\\\'),'Native TeX must delimit matrix rows.');
 const zeroEinstein=await result('loadmetric(minkowskicart);fieldcomponents(Einstein)');
 assert.equal(zeroEinstein,'[[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]');
 const sphereMetric=await result('loadmetric(sphere2);fieldcomponents(g)');
 assert.ok(sphereMetric.startsWith('[[1, 0], [0, '),'The 2-sphere metric must preserve 2x2 rows: '+sphereMetric);
 const flrwMetric=await result('loadmetric(flrwflat);fieldcomponents(g)');
 assert.equal((flrwMetric.match(/\], \[/g)||[]).length,3,'FLRW must have four matrix rows: '+flrwMetric);
 assert.ok(flrwMetric.includes('a'),'FLRW scale factor must appear: '+flrwMetric);
 assert.equal(await result('loadmetric(minkowskicart);fieldequations(Einstein,0)'),'[]');
 assert.equal(await result('loadmetric(minkowskicart);fieldequations(Einstein,Ricci)'),'[]');
 assert.equal(await result('loadmetric(schwarzschild);fieldequations(Einstein,0)'),'[]','Schwarzschild must satisfy vacuum Einstein equations');
 assert.equal(await result('loadmetric(minkowskicart);fieldequations(Einstein+0*g,0)'),'[]');
 assert.equal(await result('loadmetric(sphere2);fieldequations(Ricci-g,0)'),'[]','Unit 2-sphere satisfies Ricci_ab = g_ab');
 assert.equal(await result('loadmetric(sphere2);fieldresiduals(fieldequations(Ricci-g,0))'),'[]');
 const sphereLambda=await result('loadmetric(sphere2);fieldequations(Einstein+Lambda*g,0)');
 assert.equal((sphereLambda.match(/ = 0/g)||[]).length,1,'Only Lambda = 0 is independent on S2: '+sphereLambda);
 assert.ok(sphereLambda.includes('Lambda'));
 assert.equal(await result('independenteqs([u=0,u*v=0])'),'[u = 0]');
 assert.equal((await result('independenteqs([u=0,u+v=0])')).match(/ = 0/g).length,2);
 
 assert.equal(await result('pdecheck(diff(Phi(t,z),t)=2*t*z,diff(Phi(t,z),z)=t^2,t,z)'),'Mixed-partial compatibility verified: 0 = 0.');
 assert.equal(await result('pdesubstitute(diff(R(t,r),t,r),pdeprolongrules([diff(R(t,r),t)=t*r],[r]))'),'t');

 const cosmological=await result('loadmetric(minkowskicart);fieldequations(Einstein+Lambda*g,0)');
 assert.ok(cosmological.includes('Lambda'),'Cosmological term should be preserved: '+cosmological);
 const scaledPacket=await ok('loadmetric(minkowskicart);fieldcomponents(Lambda*g)');
 const scaledResult=scaledPacket.outputs[0].results.at(-1);
 assert.equal(scaledResult.value,'[[-Lambda, 0, 0, 0], [0, Lambda, 0, 0], [0, 0, Lambda, 0], [0, 0, 0, Lambda]]','Scaled Minkowski metric must be a 4x4 matrix, not a flattened 16-component list.');
 assert.ok(scaledResult.latex.includes('\\begin{pmatrix}'),'Scaled Minkowski metric must render as a LaTeX matrix.');
 const scaled=scaledResult.value;
 assert.ok(scaled.includes('Lambda'),'Scaled metric must retain Lambda: '+scaled);
 await bad('loadmetric(minkowskicart);fieldcomponents(g+1)');

 const sphere=await result('loadmetric(sphere2);fieldcomponents(Ricci)');
 assert.ok(sphere.includes('1'),'The unit 2-sphere Ricci tensor must be nonzero: '+sphere);
 await bad('fieldequations(Einstein,T)');
 const basis=await result('fieldbasis([x+y=2,2*x+2*y=4,x-y=0],[x,y])');
 assert.equal((basis.match(/ = 0/g)||[]).length,2,'Two independent linear constraints expected: '+basis);
 await bad('fieldbasis([x+y=2,2*x+2*y=5],[x,y])');
 await bad('fieldbasis([x^2=2],[x])');

 
 console.log('PASS v0.41 bounded field equation utilities');
})().catch(e=>{console.error(e);process.exitCode=1;});
