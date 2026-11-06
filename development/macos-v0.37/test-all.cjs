'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path');
const {build}=require('./build.cjs');
const preview=build();
console.log('Isolated macOS v0.37 source: '+preview.to);
const tests=['test-build.cjs','test-algebra.cjs','test-curvature.cjs','test-tensor.cjs','test-scientific-tools.cjs','test-stability.cjs'];
for(const t of tests){const proc=spawnSync(process.execPath,[path.join(__dirname,t)],{stdio:'inherit',timeout:180000});if(proc.error||proc.status!==0)throw Error(t+' failed: '+(proc.error?.message||proc.status));}
console.log('PASS all macOS v0.37 source checkpoints; native DMG requires macOS');
