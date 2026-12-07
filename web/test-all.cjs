// Tensoria Web 0.50 — verified distribution regression.
'use strict';
const {spawnSync}=require('node:child_process');
for(const test of ['tests/test-algebra-051.cjs','tests/test-algebra-051b.cjs','tests/test-geometry-051c.cjs','tests/test-workflow-051b.cjs','tests/test-integrity-050b.cjs','tests/test-engine-050b.cjs','tests/test-portable-050b.cjs']){
 const r=spawnSync(process.execPath,[test],{cwd:__dirname,encoding:'utf8',timeout:120000,maxBuffer:2*1024*1024});
 if(r.status!==0){process.stderr.write((r.stdout||'')+(r.stderr||''));process.exit(r.status||1);}
 process.stdout.write((r.stdout||'').trim()+'\n');
}
console.log('PASS Tensoria Web 0.51c DEV local tests.');
