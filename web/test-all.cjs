/* Tensoria Web v0.2 compatible suite; legacy v0.9 tests remain archived. */
const {spawnSync}=require('node:child_process');
const files=['test.cjs','test-dependencies.cjs','test-equations.cjs','test-history.cjs','test-tensors.cjs','test-session.cjs','test-server.cjs','test-web36-parity.cjs','test-web-worker.cjs','test-portable.cjs','test-tw-roundtrip.cjs'];
for(const file of files){const result=spawnSync(process.execPath,[file],{cwd:__dirname,encoding:'utf8',timeout:60000});
 if(result.status!==0){process.stderr.write((result.stdout||'')+(result.stderr||''));process.exit(result.status||1);}
 console.log(file+': '+(result.stdout||'').trim().split('\n').at(-1));}
console.log('Tensoria Web v0.2: '+files.length+' suites passed.');
