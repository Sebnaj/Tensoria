'use strict';
// Current package regression; preserved prior v0.50 preview is archival only.
const {spawnSync}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const p=spawnSync(process.execPath,['web/test-all.cjs'],{cwd:root,stdio:'inherit',timeout:180000});
process.exit(p.status||0);
