'use strict';
// Requires node development/macos-v0.51/build.cjs first.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');const dist=path.join(__dirname,'.preview');
const p=path.join(dist,'TensorWorksheetMac/Resources/Engine');
const read=x=>fs.readFileSync(x,'utf8'),sha=x=>crypto.createHash('sha256').update(fs.readFileSync(x)).digest('hex');
assert.equal(sha(path.join(p,'algebra-051.js')),sha(path.join(root,'web/dist/algebra-051.js')));
assert.ok(read(path.join(p,'bridge.cjs')).includes("'algebra-051','session'"));
assert.ok(read(path.join(dist,'TensorWorksheetMac/TensorWorksheetMacApp.swift')).includes('ver. 0.51 DEV'));
assert.ok(read(path.join(dist,'Tensoria.xcodeproj/project.pbxproj')).includes('MARKETING_VERSION = 0.51.0;'));
console.log('PASS native 0.51 source parity and overlay markers');
