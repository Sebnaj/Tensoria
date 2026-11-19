'use strict';
// Tensoria Web 0.50: the validated web/dist folder is the authoritative snapshot.
// Unlike the earlier development generator, this intentionally DOES NOT rebuild
// it from older overlays or modify the mathematical engine.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const tests=spawnSync(process.execPath,['web/test-all.cjs'],{cwd:root,stdio:'inherit',timeout:180000});
if(tests.status!==0)throw Error('Web 0.50 validation failed; no preview copied.');
const src=path.join(root,'web','dist'),target=path.join(__dirname,'.preview');
if(fs.existsSync(target))fs.rmSync(target,{recursive:true,force:true});
fs.cpSync(src,target,{recursive:true});
console.log('Web 0.50 validated snapshot copied to '+target);
module.exports={to:target};
