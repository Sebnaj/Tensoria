'use strict';
/* Native Metric Studio v0.51k overlay. Based on the exact 0.51j macOS
 * development preview; does NOT modify the installed stable application.
 * Built-in catalog is generated from the SAME engine JS shipped in this app.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {to}=require('../macos-v0.51j/build.cjs');
const root=path.resolve(__dirname,'../..');
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
const swift=path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift');
const panel=path.join(to,'TensorWorksheetMac/TensoriaPanels.swift');
const referenceSwift=fs.readFileSync(path.join(root,'macos/TensorWorksheetMac/TensorWorksheetMacApp.swift'),'utf8');
const referencePanel=fs.readFileSync(path.join(root,'macos/TensorWorksheetMac/TensoriaPanels.swift'),'utf8');
function once(source,find,change,where){
 const n=source.split(find).length-1;
 if(n!==1)throw Error('0.51k source mismatch at '+where+': '+n+' occurrences');
 return source.replace(find,change);
}
function section(text,start,end){
 const a=text.indexOf(start),b=text.indexOf(end,a+start.length);
 if(a<0||b<0)throw Error('Missing 0.51k source markers: '+start+' / '+end);
 return text.slice(a,b);
}
// Keep the exact existing v0.51j editor, scientific tools, help panels and
// algebra intact. Only swap out Metric Studio and add catalog properties.
let body=fs.readFileSync(panel,'utf8');
const studioStart='struct MetricStudioView: View {';
const studioEnd='// MARK: - Unified native Preferences window';
body=once(body,section(body,studioStart,studioEnd),
 section(referencePanel,studioStart,studioEnd),'MetricStudio');
fs.writeFileSync(panel,body);
let model=fs.readFileSync(swift,'utf8');
const definitions='    var customMetricDefinitions: [[String: Any]] { customMetricPresets }\n';
const defsReference=section(referenceSwift,definitions,'    func saveMetricPreset(');
model=once(model,definitions,defsReference,'WorkspaceModel catalog');
const oldProtect='let builtin = Set(["minkowskicart", "minkowskispherical", "schwarzschild", "flrwflat", "sphere2"])';
model=once(model,oldProtect,'let builtin = Set(builtinMetricNames.map { $0.lowercased() })','custom metric validation');
const oldSaved='let builtins = Set(["minkowskicart", "minkowskispherical", "schwarzschild", "flrwflat", "sphere2"])';
model=once(model,oldSaved,'let builtins = Set(builtinMetricNames.map { $0.lowercased() })','savemetric persistence');
fs.writeFileSync(swift,model);
// Do not duplicate or hardcode metric identifiers. Import the catalog
// directly from the bundled runtime (including the v0.41 extension).
const ctx=vm.createContext({console,structuredClone});
for(const file of ['metrics.js','metrics-builtin-041.js']){
 const source=path.join(engine,file);
 if(!fs.existsSync(source))throw Error('Missing built-in engine metric module: '+source);
 vm.runInContext(fs.readFileSync(source,'utf8'),ctx,{filename:file});
}
const catalog=ctx.DefaultMetrics;
if(!Array.isArray(catalog)||catalog.length<11)throw Error('Built-in catalog missing expected metric definitions');
for(const entry of catalog){
 if(!entry.name||!entry.label||!entry.metric||!Array.isArray(entry.coordinates)||
 !Array.isArray(entry.dependencies))throw Error('Invalid built-in catalog entry');
}
fs.writeFileSync(path.join(engine,'builtin-metrics.json'),JSON.stringify(catalog,null,2)+'\n');
console.log('PASS native v0.51k Metric Studio: '+catalog.length+
 ' exact built-in definitions, fully editable custom copies, saved/custom metric labels and load names');
module.exports={to,catalog};
