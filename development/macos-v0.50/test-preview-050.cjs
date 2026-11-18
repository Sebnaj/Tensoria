'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'.preview');
const pbx=fs.readFileSync(path.join(root,'Tensoria.xcodeproj','project.pbxproj'),'utf8');
const swift=fs.readFileSync(path.join(root,'TensorWorksheetMac','TensorWorksheetMacApp.swift'),'utf8');
const pkg=fs.readFileSync(path.join(root,'package-dmg.sh'),'utf8');
for(const [label,text,fragment] of [
 ['version',pbx,'MARKETING_VERSION = 0.50.0;'],
 ['bundle',pbx,'PRODUCT_BUNDLE_IDENTIFIER = org.tensoria.mac;'],
 ['product',pbx,'PRODUCT_NAME = Tensoria;'],
 ['display',pbx,'INFOPLIST_KEY_CFBundleDisplayName = Tensoria;'],
 ['visible marker',swift,'Text("ver. 0.50")'],
 ['LF inline math',swift,'private static func inlineText046LF('],
 ['LF safe close',swift,'private func loadCheckpointsAfterClose046LF('],
 ['DMG',pkg,'Tensoria-v0.50-${MACHINE}-unsigned.dmg'],
 ['volume',pkg,"-volname 'Tensoria 0.50'"]])assert(text.includes(fragment),label+' missing');
assert.equal(pbx.split('MARKETING_VERSION = 0.50.0;').length-1,2);
assert(!swift.includes('Text("ver. 0.46LF")'));
assert(fs.existsSync(path.join(root,'TensorWorksheetMac','Resources','Engine','bridge.cjs')));
console.log('PASS v0.50: identity, preserved LF fixes, packaged engine and DMG name');