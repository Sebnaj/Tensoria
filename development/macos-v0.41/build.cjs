'use strict';
const fs=require('node:fs'),path=require('node:path');
const base=require('../macos-v0.40/build.cjs');
const to=path.join(__dirname,'.preview');
if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(base.to,to,{recursive:true});
const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
let pbx=fs.readFileSync(project,'utf8');
if((pbx.match(/MARKETING_VERSION\s*=\s*0\.40\.0;/g)||[]).length!==2)throw Error('Unexpected v0.40 project version');
fs.writeFileSync(project,pbx.replace(/MARKETING_VERSION\s*=\s*0\.40\.0;/g,'MARKETING_VERSION = 0.41.0;'));
const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
fs.copyFileSync(path.join(__dirname,'field-equations-041.js'),path.join(engine,'field-equations-041.js'));
const bridge=path.join(engine,'bridge.cjs');
const source=fs.readFileSync(bridge,'utf8');
if(!source.includes("'equations-040','session'"))throw Error('Unexpected v0.40 overlay order');
fs.writeFileSync(bridge,source.replace("'equations-040','session'","'equations-040','field-equations-041','session'"));
const pkg=path.join(to,'package-dmg.sh');
let script=fs.readFileSync(pkg,'utf8');
if(!script.includes('Tensoria-v0.40-${MACHINE}-unsigned.dmg'))throw Error('Unexpected DMG name');
script=script.replace('Tensoria-v0.40-${MACHINE}-unsigned.dmg','Tensoria-v0.41-${MACHINE}-unsigned.dmg').replace("Tensoria 0.40'","Tensoria 0.41'");
fs.writeFileSync(pkg,script);
// Field/tensor commands must depend on the active metric during Run Affected.
const sessionFile=path.join(engine,'session.js');
let session=fs.readFileSync(sessionFile,'utf8');
const oldDeps='checkcontractedbianchi|riccisquared';
if(!session.includes(oldDeps))throw Error('Unexpected session dependency tracking.');
session=session.replace(oldDeps,'fieldcomponents|fieldequations|fieldbasis|fieldreduce|pdesubstitute|pdeprolong|pdeprolongrules|pdecompatibility|pdecheck|'+oldDeps);
fs.writeFileSync(sessionFile,session);
const swift=path.join(to,'TensorWorksheetMac','TensorWorksheetMacApp.swift');
let native=fs.readFileSync(swift,'utf8');
const begin=native.indexOf('    func exportLaTeX() {');
const end=native.indexOf('    func cancelCalculation() {',begin);
if(begin<0||end<0||native.indexOf('    func exportLaTeX() {',begin+1)!==-1)throw Error('Unexpected native export implementation. Refusing to patch.');
const methods=fs.readFileSync(path.join(__dirname,'native-export-methods.swift.txt'),'utf8');
native=native.slice(0,begin)+methods+'\n'+native.slice(end);

const closingBegin=native.indexOf('    func closeDocument(_ id: UUID) {');
const closingEnd=native.indexOf('    func rename(_ title: String, document id: UUID) {',closingBegin);
if(closingBegin<0||closingEnd<0)throw Error('Unexpected native tab close implementation.');
const closingMethods=fs.readFileSync(path.join(__dirname,'tab-close-041.swift.txt'),'utf8');
native=native.slice(0,closingBegin)+closingMethods+'\n'+native.slice(closingEnd);
const editorStart=native.indexOf('private struct SyntaxEditor: NSViewRepresentable {');
const editorEnd=native.indexOf('// AppKit line-number gutter.',editorStart);
if(editorStart<0||editorEnd<0)throw Error('Unexpected native editor implementation.');
const editorPart=native.slice(editorStart,editorEnd);
const editorAnchor='    private var backgroundColor: NSColor {';
if(!editorPart.includes(editorAnchor))throw Error('Unexpected native editor teardown anchor.');
const teardown=[
'    static func dismantleNSView(_ scroll: NSScrollView, coordinator: Coordinator) {',
'        guard let view = scroll.documentView as? NSTextView else { return }',
'        view.delegate = nil',
'        if let window = view.window, window.firstResponder === view {',
'            window.makeFirstResponder(nil)',
'        }',
'        scroll.verticalRulerView?.clientView = nil',
'        scroll.verticalRulerView = nil',
'    }',
''
].join('\n');
native=native.slice(0,editorStart)+editorPart.replace(editorAnchor,teardown+editorAnchor)+native.slice(editorEnd);

fs.writeFileSync(swift,native);
console.log('Isolated Tensoria v0.41 preview: '+to);
module.exports={to,engine,project};
