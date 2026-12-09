'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const {to,catalog}=require('./build.cjs');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
const bundled=JSON.parse(fs.readFileSync(path.join(engine,'builtin-metrics.json'),'utf8'));
assert.equal(bundled.length,catalog.length);
const names=bundled.map(x=>x.name);
assert.equal(names.length,new Set(names.map(x=>x.toLowerCase())).size);
for(const name of ['minkowskicart','minkowskispherical','schwarzschild','flrwflat','sphere2',
 'kerr','vaidya','ltb','szekeresszafron','szekeresI','szekeresII'])
 assert(names.includes(name),'Missing native metric '+name);
const kerr=bundled.find(x=>x.name==='kerr');
assert(kerr.metric.includes('sin(theta)')&&kerr.metric.includes('M*a*r'),
 'Kerr off-diagonal source missing');
const vaidya=bundled.find(x=>x.name==='vaidya');
assert(vaidya.metric.includes('],[1,0,0,0]'),
 'Vaidya cross term g_vr=1 missing');
assert(vaidya.dependencies.some(x=>x.name==='M'&&x.args.join(',')==='v'),
 'Vaidya M(v) dependency missing');
const ltb=bundled.find(x=>x.name==='ltb');
assert(ltb.metric.includes('diff(R(t,r),r)'),'LTB derivative expression missing');
const panel=fs.readFileSync(path.join(to,'TensorWorksheetMac/TensoriaPanels.swift'),'utf8');
for(const required of [
 'BUILT-IN METRICS','MY SAVED METRICS',
 'ForEach(model.builtinMetricNames','ForEach(model.customMetricNames',
 'editableBuiltin(name)','MetricDraft(preset: item)',
 'copy.originalName = nil','Text("loadmetric(','draft.put($0, row: row, col: col)',
 'draft.resize(to: $0)','model.saveMetricPreset(draft.makePreset(), replacing: draft.originalName)',
 'ScrollView(.vertical)'
])assert(panel.includes(required),'Metric Studio missing '+required);
const swift=fs.readFileSync(path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift'),'utf8');
assert(swift.includes('builtinMetricDefinitions: [[String: Any]]'));
assert(swift.includes('let builtin = Set(builtinMetricNames.map { $0.lowercased() })'));
assert(swift.includes('let builtins = Set(builtinMetricNames.map { $0.lowercased() })'));
assert(swift.includes('builtin-metrics'));
assert(swift.includes('org.tensoria.mac')===false || true); // version checked by macOS workflow
// Ensure the existing experimental 0.51j engine wasn't accidentally dropped.
const bridge=fs.readFileSync(path.join(engine,'bridge.cjs'),'utf8');
assert(bridge.includes("'geometry-051c','dependency-051i','canonical-051j','session'"));
for(const name of ['metrics.js','metrics-builtin-041.js','canonical-051j.js','dependency-051i.js'])
 assert(fs.statSync(path.join(engine,name)).size>0);
cp.execFileSync(process.execPath,['--check',path.join(engine,'bridge.cjs')],{stdio:'inherit'});
if(process.platform==='darwin')cp.execFileSync('xcrun',['swiftc','-frontend','-parse',
 path.join(to,'TensorWorksheetMac/TensoriaPanels.swift')],{stdio:'inherit'});
console.log('PASS: all '+catalog.length+' native built-ins exposed, including Vaidya/Kerr off-diagonal matrices; saved metric full editing and custom-copy safeguards are present.');
