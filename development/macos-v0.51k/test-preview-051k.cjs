'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {to}=require('./build.cjs');
const root=path.resolve(__dirname,'../..');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
const actual=fs.readFileSync(path.join(engine,'factor-051k.js'));
const expected=fs.readFileSync(path.join(root,'development/geometry-v0.51k-factors/factor-051k-experimental.js'));
assert.deepEqual(actual,expected);
const bridge=fs.readFileSync(path.join(engine,'bridge.cjs'),'utf8');
assert(bridge.includes("'canonical-051j','factor-051k','session'"));
const pbx=fs.readFileSync(path.join(to,'Tensoria.xcodeproj/project.pbxproj'),'utf8');
assert(pbx.includes('MARKETING_VERSION = 0.51.11;'));
assert(pbx.includes('org.tensoria.mac.experimental.v051k'));
assert(fs.readFileSync(path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift'),'utf8').includes('ver. 0.51k DEV'));
for(const name of ['dependency-051i.js','canonical-051j.js','factor-051k.js','bridge.cjs'])
 cp.execFileSync(process.execPath,['--check',path.join(engine,name)],{stdio:'inherit'});
if(process.platform==='darwin')cp.execFileSync('xcrun',['swiftc','-frontend','-parse',path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift')],{stdio:'inherit'});
const request={id:'smoke',type:'runAll',cells:[
 {id:'m',source:'loadmetric(minkowskicart);'},
 {id:'on',source:'geometry_mode051k(on);'},
 {id:'r',source:'ricci(1,1);'},
 {id:'stats',source:'geometry_stats051k();'}
]};
const proc=cp.spawnSync(process.execPath,[path.join(engine,'bridge.cjs')],{
 input:JSON.stringify(request)+'\n',encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
if(proc.error||proc.status!==0)throw Error('Bridge smoke crashed: '+String(proc.error||proc.stderr||proc.status));
const messages=proc.stdout.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
const response=messages.find(x=>x.id==='smoke');
assert(response?.ok===true&&!response.halted,'Native v0.51k smoke failed: '+JSON.stringify(response).slice(0,2000));
assert.equal(response.outputs?.[2]?.results?.at(-1)?.value,'0');
assert(response.outputs?.[3]?.results?.at(-1)?.value?.includes('0.51k enabled=true'));
console.log('PASS v0.51k preview build identity, module order, source match and actual SymEngine Minkowski Ricci');
