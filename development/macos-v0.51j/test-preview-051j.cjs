'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
const {to}=require('./build.cjs');
const root=path.resolve(__dirname,'../..');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
for(const [target,source] of [
 ['dependency-051i.js','development/geometry-v0.51i-deps/dependency-051i-experimental.js'],
 ['canonical-051j.js','development/geometry-v0.51j-canonical/canonical-051j-experimental.js']
])assert.deepEqual(fs.readFileSync(path.join(engine,target)),fs.readFileSync(path.join(root,source)),target+' differs from source');
const bridge=fs.readFileSync(path.join(engine,'bridge.cjs'),'utf8');
assert(bridge.includes("'geometry-051c','dependency-051i','canonical-051j','session'"),
 'Canonical geometry must be loaded AFTER dependency and BEFORE session');
assert(fs.readFileSync(path.join(engine,'VERSION-051j.txt'),'utf8').includes('0.51j EXPERIMENTAL'));
const swift=fs.readFileSync(path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift'),'utf8');
assert(swift.includes('Ready · Tensoria v0.51j DEV'));
const project=fs.readFileSync(path.join(to,'Tensoria.xcodeproj/project.pbxproj'),'utf8');
assert(project.includes('MARKETING_VERSION = 0.51.10;'));
assert(project.includes('org.tensoria.mac.experimental.v051j'));
for(const name of ['dependency-051i.js','canonical-051j.js','bridge.cjs'])
 cp.execFileSync(process.execPath,['--check',path.join(engine,name)],{stdio:'inherit'});
if(process.platform==='darwin')
 cp.execFileSync('xcrun',['swiftc','-frontend','-parse',
  path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift')],{stdio:'inherit'});
// Exercise the real bundled macOS bridge under the actual SymEngine engine,
// not a mocked dependency layer. It must accept opt-in and give exact zero
// for the simplest flat metric, then report its mode in the diagnostic cell.
const cells=[
 {id:'m',source:'loadmetric(minkowskicart);'},
 {id:'on',source:'geometry_mode051j(on);'},
 {id:'r',source:'ricci(1,1);'},
 {id:'stats',source:'geometry_stats051j();'}
];
const request={id:'051j-smoke',type:'runAll',cells};
const proc=cp.spawnSync(process.execPath,[path.join(engine,'bridge.cjs')],{
 input:JSON.stringify(request)+'\n',encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024
});
if(proc.error||proc.status!==0)throw Error('Experimental bridge crashed: '+String(proc.error||proc.stderr||proc.status));
const messages=proc.stdout.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
assert(messages.some(x=>x.type==='ready'),'Missing native bridge ready message');
const response=messages.find(x=>x.id==='051j-smoke');
assert(response?.ok===true && response.halted!==true,
 'Native 0.51j smoke failed: '+JSON.stringify(response?.outputs||response).slice(0,1600));
assert.equal(response.outputs?.[2]?.results?.at(-1)?.value,'0','Minkowski Ricci must equal zero');
assert(response.outputs?.[3]?.results?.at(-1)?.value?.includes('enabled=true'),
 '0.51j opt-in status missing');
console.log('PASS native 0.51j files, bridge order, app identity, and real-WASM flat Ricci smoke.');
