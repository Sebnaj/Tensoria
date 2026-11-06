'use strict';
// Source regression for the native-tab boundaries. AppKit/SwiftUI behavior
// still requires macOS manual verification; this does not simulate the UI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = fs.readFileSync(__dirname+'/TensorWorksheetMac/TensorWorksheetMacApp.swift','utf8');
assert.match(src, /func newDocument\(\) \{[\s\S]*?documents\.append\(doc\)[\s\S]*?selectedID = doc\.id[\s\S]*?selectedCellID = doc\.cells\.first\?\.id/);
const creation = src.slice(src.indexOf('func newDocument()'),src.indexOf('func closeDocument('));
assert.doesNotMatch(creation, /select\(doc\.id\)|loadCheckpoints\(\)|writeRecovery\(\)|bridge\.start\(/);
assert.match(src, /func sourceBinding\(id: UUID, documentID: UUID\)/);
assert.match(src, /self\.selectedID == documentID/);
assert.match(src, /\.id\(model\.selectedID\)/);
assert.match(src, /func focusCell\(_ cellID: UUID, in documentID: UUID\)/);
assert.doesNotMatch(src, /\$focusedCell/);
console.log('PASS: new worksheets bypass history I/O, native editors scoped to worksheet ID, cross-document writes/focus guarded');
